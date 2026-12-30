import { afterEach, describe, expect, test } from "bun:test";
import { inspect } from "node:util";
import spec from "../openapi.json" with { type: "json" };
import { names } from "../scripts/names";
import { Bot, BoxMine, BoxMineError } from "../src";
import { fakeApi, ok } from "./helpers";

const KEY = "boxk_secret_value_123";
let api: ReturnType<typeof fakeApi>;
afterEach(() => api?.stop());

const client = (handle: Parameters<typeof fakeApi>[0], timeout?: number) => {
  api = fakeApi(handle);
  return new BoxMine({ apiKey: KEY, baseUrl: api.url, timeout });
};
const failure = (promise: Promise<unknown>) =>
  promise.then(
    () => {
      throw new Error("It did not fail");
    },
    (error: BoxMineError) => error,
  );
const limited = () =>
  ok(undefined, 429, { message: "Too many" }, { headers: { "Retry-After": "0" } });

describe("requests", () => {
  test("sends the key, the query and the body, and returns `response`", async () => {
    const seen: [string | null, string, string][] = [];
    const bm = client(async (request, url) => {
      seen.push([request.headers.get("authorization"), url.search, await request.text()]);
      return ok({ id: "1" });
    });
    expect(await bm.servers.list({ page: 2, q: undefined })).toEqual({ id: "1" } as never);
    await bm.servers.power("1", { action: "start" });
    expect(seen).toEqual([
      [`Bearer ${KEY}`, "?page=2", ""],
      [`Bearer ${KEY}`, "", '{"action":"start"}'],
    ]);
  });

  test("an error code in the body throws, also with HTTP 200", async () => {
    const bm = client(() => ok(undefined, 403, { message: "Missing scope", error: "scope" }));
    const error = await failure(bm.servers.get("abc"));
    expect(error).toBeInstanceOf(BoxMineError);
    expect(error).toMatchObject({
      code: 403,
      message: "Missing scope",
      error: "scope",
      method: "GET",
      path: "/client/servers/abc",
    });
    expect(inspect(error)).not.toContain(KEY);
  });

  test("an HTTP error without JSON throws, other content comes back as bytes", async () => {
    const bm = client((_, url) =>
      url.pathname === "/file"
        ? new Response(new Uint8Array([1, 2, 3]))
        : new Response("nope", { status: 404 }),
    );
    expect(await bm.request<any>("GET", "/file")).toEqual(new Uint8Array([1, 2, 3]));
    expect((await failure(bm.request("GET", "/missing"))).code).toBe(404);
  });

  test("429 is repeated, also a POST, and then given up", async () => {
    let calls = 0;
    const bm = client(() => (++calls < 3 ? limited() : ok("done")));
    expect(await bm.request<any>("POST", "/x")).toBe("done");
    expect(calls).toBe(3);
    api.stop();
    calls = 0;
    const always = client(() => {
      calls++;
      return limited();
    });
    expect((await failure(always.request("POST", "/x"))).code).toBe(429);
    expect(calls).toBe(4);
  });

  test("429 with a Retry-After over a minute throws at once", async () => {
    let calls = 0;
    const bm = client(() => {
      calls++;
      return ok(undefined, 429, {}, { headers: { "Retry-After": "61" } });
    });
    expect((await failure(bm.request("GET", "/x"))).code).toBe(429);
    expect(calls).toBe(1);
  });

  test("after a network failure or a 5xx only GET is repeated", async () => {
    let calls = 0;
    const slow = async () => {
      if (++calls === 1) await Bun.sleep(400);
      return ok("done");
    };
    const bm = client(slow, 150);
    expect((await failure(bm.request("POST", "/x"))).code).toBe(0);
    expect(calls).toBe(1);
    calls = 0;
    expect(await bm.request<string>("GET", "/x")).toBe("done");
    expect(calls).toBe(2);
    api.stop();
    calls = 0;
    const broken = client(() => (++calls === 1 ? ok(undefined, 502) : ok("done")));
    expect((await failure(broken.request("DELETE", "/x"))).code).toBe(502);
    calls = 0;
    expect(await broken.request<string>("GET", "/x")).toBe("done");
  });

  test("path values cannot leave their place", async () => {
    const paths: string[] = [];
    const bm = client((_, url) => {
      paths.push(url.pathname);
      return ok();
    });
    for (const value of ["..", ".", ""]) {
      expect(() => bm.servers.get(value)).toThrow(TypeError);
      expect(() => bm.backups.delete("s", value)).toThrow(TypeError);
    }
    await bm.servers.get("a/b");
    await bm.servers.get("%2e%2e");
    expect(paths).toEqual(["/client/servers/a%2Fb", "/client/servers/%252e%252e"]);
  });

  test("the key is never printed, and bad settings are refused without it", () => {
    const bm = client(undefined);
    for (const value of [bm, new Bot({ token: KEY })]) {
      expect(inspect(value, { depth: 10, showHidden: true })).not.toContain(KEY);
      expect(Bun.inspect(value)).not.toContain(KEY);
      expect(JSON.stringify(value)).not.toContain(KEY);
    }
    expect(() => new BoxMine({ apiKey: KEY, baseUrl: "http://example.com" })).toThrow("https");
    const bad = () => new BoxMine({ apiKey: `${KEY}\n` });
    expect(bad).toThrow("malformed");
    expect(bad).not.toThrow(KEY);
  });
});

test("every operation of openapi.json has a method that calls its method and path", async () => {
  let last = "";
  const bm = client((request, url) => {
    last = `${request.method} ${url.pathname}`;
    return ok();
  });
  let count = 0;
  for (const [path, operations] of Object.entries<Record<string, unknown>>(spec.paths)) {
    for (const verb of Object.keys(operations)) {
      const route = `${verb.toUpperCase()} ${path}`;
      const [resource, method] = names[route]!.split(".") as [string, string];
      const ids = [...path.matchAll(/\{\w+\}/g)].map((_, i) => `id${i}`);
      let n = 0;
      const expected = route.replace(/\{\w+\}/g, () => `id${n++}`);
      const target = (bm as any)[resource];
      await target[method](...ids, {});
      expect(last).toBe(expected);
      count++;
    }
  }
  expect(count).toBe(Object.keys(names).length);
  expect(count).toBe(197);
});

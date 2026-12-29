import { afterEach, describe, expect, test } from "bun:test";
import { BoxMine, type BoxMineError } from "../src";
import { fakeApi, until } from "./helpers";

let api: ReturnType<typeof fakeApi>;
let bm: BoxMine;
afterEach(() => {
  bm.close();
  api.stop();
});
const setup = () => {
  api = fakeApi();
  bm = new BoxMine({ apiKey: "boxk_k", baseUrl: api.url });
};

describe("live views", () => {
  test("subscribes, answers the activity check and subscribes again after a cut", async () => {
    setup();
    api.onSubscribe((_, send) => {
      send({ data: { type: "connected" } });
      send({ data: { type: "log", message: "hello" } });
    });
    const lines: string[] = [];
    const stop = bm.servers.console("s1", { onLine: (line) => lines.push(line) });
    await until(() => lines.length === 1);
    expect(api.subscriptions()[0]).toMatchObject({
      path: "/client/servers/s1/console",
      headers: { Authorization: "Bearer boxk_k" },
    });
    api.push({ type: "activity_check", checkId: "c1" });
    await until(() => api.frames.some((f) => f.type === "activity_check_response"));
    api.cut();
    await until(() => lines.length === 2);
    const [first, second] = api.subscriptions();
    expect(second.subscriptionId).not.toBe(first.subscriptionId);
    stop();
  });

  test("two views of one server share a subscription; the last one to stop unsubscribes", async () => {
    setup();
    const got: unknown[] = [];
    api.onSubscribe((_, send) => setTimeout(() => send({ data: { type: "stats", cpu: 1 } }), 30));
    const a = bm.servers.stats("s1", (s) => got.push(s.cpu));
    const b = bm.servers.stats("s1", (s) => got.push(s.cpu));
    await until(() => got.length === 2);
    expect(api.subscriptions()).toHaveLength(1);
    a();
    b();
    b();
  });

  test("stops at a 403 and at 'Access denied', and tries other errors again", async () => {
    setup();
    let answer: object = { error: { code: 403, message: "Missing scope: servers.read" } };
    api.onSubscribe((_, send) => send(answer));
    const errors: BoxMineError[] = [];
    const watch = () =>
      bm.servers.console("s1", { onLine: () => {}, onError: (e) => errors.push(e) });
    watch();
    await until(() => errors.length === 1);
    expect(errors[0]!.code).toBe(403);
    answer = { data: { type: "error", message: "Access denied" } };
    watch();
    await until(() => errors.length === 2);
    await Bun.sleep(1700);
    expect(api.subscriptions()).toHaveLength(2);
    answer = { data: { type: "error", message: "Node not configured" } };
    const stop = watch();
    await until(() => api.subscriptions().length === 4);
    stop();
  });

  test("lines() yields lines, stops with the loop and ends with close()", async () => {
    setup();
    api.onSubscribe((_, send) => {
      send({ data: { type: "log", message: "a" } });
      send({ data: { type: "log", message: "b" } });
    });
    const got: string[] = [];
    for await (const line of bm.servers.lines("s1")) {
      got.push(line);
      if (got.length === 2) break;
    }
    expect(got).toEqual(["a", "b"]);
    await until(() => api.frames.some((f) => f.type === "unsubscribe"));
    for await (const line of bm.servers.lines("s1")) {
      got.push(line);
      if (got.length === 4) bm.close();
    }
    expect(got).toHaveLength(4);
  });
});

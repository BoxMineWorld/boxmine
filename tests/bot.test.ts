import { afterEach, describe, expect, test } from "bun:test";
import { Bot, BoxMineError, type CommandContext } from "../src";
import { fakeApi, ok, until } from "./helpers";

let api: ReturnType<typeof fakeApi>;
let bot: Bot;
afterEach(() => {
  bot.stop();
  api.stop();
});

const posts: { path: string; body: any }[] = [];
let revoked = false;
let cursor = 0;
const id = (n: number) => `0190-${String(n).padStart(4, "0")}`;
const event = (n: number, type: "slash" | "prefix", command: string) => ({
  type: "event",
  event: {
    id: id(n),
    type,
    command,
    groupId: "g1",
    group: "Friends",
    user: { id: "u1", name: "Ana" },
    payload:
      type === "slash"
        ? { command, options: { sides: 6 }, interactionId: id(n) }
        : { content: `!${command} hi there`, args: ["hi", "there"] },
    interactionId: type === "slash" ? id(n) : null,
    answered: false,
    createdAt: "2026-12-29T00:00:00.000Z",
  },
});

function setup(token = "bmb_token", handle?: (url: URL) => Promise<Response | undefined>) {
  posts.length = 0;
  revoked = false;
  cursor = 100;
  api = fakeApi(async (request, url) => {
    if (request.headers.get("authorization") !== "Bearer bmb_token" || revoked) {
      return ok(undefined, 401, { message: "Invalid bot token" }, { status: 401 });
    }
    if (request.method === "POST") {
      posts.push({ path: url.pathname, body: await request.json() });
    }
    return (await handle?.(url)) ?? ok({ id: "m", createdAt: "now", bot: { name: "Helper" } });
  });
  bot = new Bot({ token, baseUrl: api.url, timeout: 300 });
}

/** The view as the API plays it: `ready`, then what is newer than `after`. */
function view(missed: () => object[] = () => []) {
  api.onSubscribe((frame, send) => {
    if (revoked) {
      send({ error: { code: 401, message: "Invalid bot token" } });
      return;
    }
    send({ data: { type: "ready", cursor: frame.query?.after ?? id(cursor) } });
    if (frame.query) for (const data of missed()) send({ data });
  });
}

describe("bot", () => {
  test("a bad token rejects start()", async () => {
    setup("bmb_wrong");
    await expect(bot.start()).rejects.toMatchObject({ code: 401 });
    expect(api.connections()).toBe(0);
  });

  test("slash and prefix commands, two replies, and nothing from before the start", async () => {
    setup();
    view();
    const seen: CommandContext[] = [];
    let ready = "";
    bot.on("ready", (me) => (ready = me.bot.name));
    bot.command("roll", async (ctx) => {
      seen.push(ctx);
      await ctx.reply("one");
      await ctx.reply({ embeds: [{ title: "two" }], image: new Uint8Array([1, 2]) });
    });
    bot.on("command", async (ctx) => {
      seen.push(ctx);
      await ctx.reply("pong");
    });
    await bot.start();
    expect(ready).toBe("Helper");
    expect(api.subscriptions()[0]).toMatchObject({ path: "/bot/v1/live" });
    expect(api.subscriptions()[0].query).toBeUndefined();
    api.push(frameOf(event(99, "prefix", "old")));
    api.push(frameOf(event(101, "slash", "roll")));
    await until(() => posts.length === 2);
    api.push(frameOf(event(102, "prefix", "say")));
    await until(() => posts.length === 3);
    expect(seen.map((c) => c.command)).toEqual(["roll", "say"]);
    expect(seen[0]).toMatchObject({ options: { sides: 6 }, args: [], group: { id: "g1" } });
    expect(seen[1]).toMatchObject({ options: {}, args: ["hi", "there"] });
    expect(posts.map((p) => p.path)).toEqual([
      `/bot/v1/interactions/${id(101)}/respond`,
      "/bot/v1/groups/g1/messages",
      "/bot/v1/groups/g1/messages",
    ]);
    expect(posts[1]!.body).toMatchObject({ embeds: [{ title: "two" }], image: "AQI=" });
    expect(new Set(posts.map((p) => p.body.nonce)).size).toBe(3);
  });

  test("a handler that throws goes to `error` and the bot goes on", async () => {
    setup();
    view();
    const errors: string[] = [];
    let ran = 0;
    bot.command("boom", () => {
      throw new Error("boom");
    });
    bot.command("ping", () => ran++);
    bot.on("error", (error, ctx) => errors.push(`${(error as Error).message} ${ctx?.command}`));
    await bot.start();
    api.push(frameOf(event(101, "prefix", "boom")));
    api.push(frameOf(event(102, "prefix", "ping")));
    await until(() => ran === 1);
    expect(errors).toEqual(["boom boom"]);
  });

  test("after a cut it asks from the last id and handles each event once", async () => {
    setup();
    view(() => [event(101, "prefix", "a"), event(102, "prefix", "b")]);
    const handled: string[] = [];
    const states: string[] = [];
    bot.on("command", (ctx) => handled.push(ctx.command));
    bot.on("disconnect", () => states.push("down"));
    bot.on("reconnect", () => states.push("up"));
    await bot.start();
    api.push(frameOf(event(101, "prefix", "a")));
    await until(() => handled.length === 1);
    api.cut();
    await until(() => handled.length === 2);
    expect(api.subscriptions()[1].query).toEqual({ after: id(101) });
    expect(handled).toEqual(["a", "b"]);
    expect(states).toEqual(["down", "up"]);
  });

  test("a view that ends is subscribed again, and a revoked token stops the bot", async () => {
    setup();
    view();
    const errors: unknown[] = [];
    let down = 0;
    bot.on("error", (error) => errors.push(error));
    bot.on("disconnect", () => down++);
    await bot.start();
    revoked = true;
    api.push(frameOf({ type: "error", message: "Stream closed" }));
    await until(() => errors.length === 1);
    expect(errors[0]).toBeInstanceOf(BoxMineError);
    expect(errors[0]).toMatchObject({ code: 401 });
    expect(down).toBe(1);
    await Bun.sleep(1700);
    expect(api.subscriptions()).toHaveLength(2);
  });

  test("send is repeated after a network failure with the same nonce", async () => {
    let calls = 0;
    setup("bmb_token", async () => {
      if (++calls === 1) await Bun.sleep(600);
      return undefined;
    });
    await bot.send("g1", "hi");
    expect(posts).toHaveLength(2);
    expect(posts[0]!.body.nonce).toBe(posts[1]!.body.nonce);
  });
});

/** A frame of the current subscription of the bot. */
function frameOf(data: object) {
  const { path, subscriptionId } = api.subscriptions().at(-1);
  return { path, subscriptionId, data };
}

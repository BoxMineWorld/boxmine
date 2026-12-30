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
const id = (n: number) => `0190-${String(n).padStart(4, "0")}`;
const event = (n: number, type: "slash" | "prefix", command: string) => ({
  op: "event",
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

/** The connection as the API plays it: `ready`, then what is newer than `after`. */
function setup({ token = "bmb_token", missed = () => [] as object[], mute = false } = {}) {
  posts.length = 0;
  revoked = false;
  api = fakeApi(async (request, url) => {
    posts.push({ path: url.pathname, body: await request.json() });
    return ok({ id: "http", createdAt: "now" });
  });
  api.onBot((frame, send) => {
    if (frame.op === "identify") {
      if (frame.token !== "bmb_token" || revoked) {
        send({ op: "closed", code: 401, message: "Invalid bot token" });
        return;
      }
      send({ op: "ready", cursor: frame.after ?? id(100), me: { bot: { name: "Helper" } } });
      if (frame.after) for (const data of missed()) send(data);
    } else if (frame.id && !mute) {
      if (frame.message?.content === "no") {
        send({ op: "result", id: frame.id, code: 403, message: "The bot is not in this group" });
      } else send({ op: "result", id: frame.id, code: 200, response: { id: "socket" } });
    }
  });
  bot = new Bot({ token, baseUrl: api.url, timeout: 300 });
}

describe("bot", () => {
  test("a bad token rejects start()", async () => {
    setup({ token: "bmb_wrong" });
    await expect(bot.start()).rejects.toMatchObject({ code: 401 });
    await Bun.sleep(1700);
    expect(api.connections()).toBe(1);
  });

  test("its commands are registered when it connects", async () => {
    setup();
    const errors: string[] = [];
    bot.on("error", (error) => errors.push((error as Error).message));
    bot.command("ping", () => {});
    bot.command("canci\u00f3n", () => {});
    bot.command(
      "roll",
      { description: "Rolls a die", options: [{ name: "sides", type: "integer", required: true }] },
      () => {},
    );
    await bot.start();
    expect(api.said("identify")[0].commands).toEqual([
      { name: "ping" },
      {
        name: "roll",
        description: "Rolls a die",
        options: [{ name: "sides", type: "integer", required: true, description: "sides" }],
      },
    ]);
    expect(errors).toEqual([expect.stringContaining("/canci\u00f3n was not registered")]);
  });

  test("each command says how it is called, and the bot has a default", async () => {
    setup();
    bot.stop();
    bot = new Bot({ token: "bmb_token", baseUrl: api.url, prefix: "#" });
    const seen: string[] = [];
    bot.command("ola", (ctx) => void seen.push(`${ctx.prefix}|${ctx.args.join(" ")}`));
    bot.command("menu", { description: "All of them", prefix: ["/", ""] }, (ctx) => {
      seen.push(ctx.prefix);
    });
    expect(bot.commands).toEqual([
      { name: "ola", prefix: ["#"] },
      { name: "menu", description: "All of them", prefix: ["/", ""] },
    ]);
    await bot.start();
    expect(api.said("identify")[0]).toMatchObject({
      prefixes: ["#"],
      commands: [{ name: "ola" }, { name: "menu", prefixes: ["/", ""] }],
    });
    expect(api.said("identify")[0].commands[0]).not.toHaveProperty("prefixes");
    const typed = event(101, "prefix", "ola");
    Object.assign(typed.event.payload, { prefix: "#" });
    api.push(typed);
    const word = event(102, "prefix", "menu");
    Object.assign(word.event.payload, { prefix: "" });
    api.push(word);
    api.push(event(103, "slash", "menu"));
    await until(() => seen.length === 3);
    expect(seen).toEqual(["#|hi there", "", "/"]);
  });

  test("without commands of its own it leaves the ones it had alone", async () => {
    setup();
    bot.on("command", () => {});
    await bot.start();
    expect(api.said("identify")[0]).not.toHaveProperty("commands");
  });

  test("slash and prefix commands, two replies, and nothing from before the start", async () => {
    setup();
    const seen: CommandContext[] = [];
    let ready = "";
    bot.on("ready", (me) => (ready = me.bot.name));
    bot.command("roll", async (ctx) => {
      seen.push(ctx);
      expect(await ctx.reply("one")).toMatchObject({ id: "socket" });
      await ctx.reply({ embeds: [{ title: "two" }], image: new Uint8Array([1, 2]) });
    });
    bot.on("command", async (ctx) => {
      seen.push(ctx);
      await ctx.reply("pong");
    });
    await bot.start();
    expect(ready).toBe("Helper");
    api.push(event(99, "prefix", "old"));
    api.push(event(101, "slash", "roll"));
    await until(() => api.said("send").length === 1);
    api.push(event(102, "prefix", "say"));
    await until(() => api.said("reply").length === 2);
    expect(seen.map((c) => c.command)).toEqual(["roll", "say"]);
    expect(seen[0]).toMatchObject({ options: { sides: 6 }, args: [], group: { id: "g1" } });
    expect(seen[1]).toMatchObject({ options: {}, args: ["hi", "there"] });
    const sent = [...api.said("reply"), ...api.said("send")];
    expect(sent).toMatchObject([
      { eventId: id(101), message: { content: "one" } },
      { eventId: id(102), message: { content: "pong" } },
      { groupId: "g1", message: { embeds: [{ title: "two" }], image: "AQI=" } },
    ]);
    expect(new Set(sent.map((m) => m.message.nonce)).size).toBe(3);
    expect(posts).toEqual([]);
  });

  test("a handler that throws, or a reply that is refused, goes to `error` and the bot goes on", async () => {
    setup();
    const errors: string[] = [];
    let ran = 0;
    bot.command("boom", () => {
      throw new Error("boom");
    });
    bot.command("no", (ctx) => ctx.reply("no"));
    bot.command("ping", () => ran++);
    bot.on("error", (error, ctx) => errors.push(`${(error as Error).message} ${ctx?.command}`));
    await bot.start();
    api.push(event(101, "prefix", "boom"));
    api.push(event(102, "slash", "no"));
    api.push(event(103, "prefix", "ping"));
    await until(() => ran === 1 && errors.length === 2);
    expect(errors).toEqual(["boom boom", "The bot is not in this group no"]);
    expect(posts).toEqual([]);
  });

  test("after a cut it asks from the last id and handles each event once", async () => {
    setup({ missed: () => [event(101, "prefix", "a"), event(102, "prefix", "b")] });
    const handled: string[] = [];
    const states: string[] = [];
    bot.on("command", (ctx) => handled.push(ctx.command));
    bot.on("disconnect", () => states.push("down"));
    bot.on("reconnect", () => states.push("up"));
    await bot.start();
    api.push(event(101, "prefix", "a"));
    await until(() => handled.length === 1);
    api.cut();
    await until(() => handled.length === 2);
    expect(api.said("identify")[1].after).toBe(id(101));
    expect(handled).toEqual(["a", "b"]);
    expect(states).toEqual(["down", "up"]);
  });

  test("a token that changed stops the bot", async () => {
    setup();
    const errors: unknown[] = [];
    let down = 0;
    bot.on("error", (error) => errors.push(error));
    bot.on("disconnect", () => down++);
    await bot.start();
    revoked = true;
    api.push({ op: "closed", code: 503, message: "Stream closed" });
    api.cut();
    await until(() => errors.length === 1);
    expect(errors[0]).toBeInstanceOf(BoxMineError);
    expect(errors[0]).toMatchObject({ code: 401 });
    expect(down).toBe(1);
    await Bun.sleep(1700);
    expect(api.said("identify")).toHaveLength(2);
  });

  test("without a connection, or without its answer, the API gets it with the same nonce", async () => {
    setup({ mute: true });
    expect(await bot.send("g1", "hi")).toMatchObject({ id: "http" });
    expect(posts).toMatchObject([{ path: "/bot/v1/groups/g1/messages", body: { content: "hi" } }]);
    bot.command("roll", (ctx) => ctx.reply("4"));
    await bot.start();
    api.push(event(101, "slash", "roll"));
    await until(() => posts.length === 2);
    expect(posts[1]!.path).toBe(`/bot/v1/interactions/${id(101)}/respond`);
    expect(posts[1]!.body.nonce).toBe(api.said("reply")[0].message.nonce);
  });
});

import { Link } from "./link.js";
import { BoxMineError, Rest, type RestOptions, segment } from "./rest.js";

export interface BotOptions extends Omit<RestOptions, "token"> {
  /** Bot token (`bmb_...`). */
  token: string;
  /** For the commands without their own. By default `/` and `!`. */
  prefix?: Prefix;
}

/**
 * What people write right before the name of a command: `/` (it is in the list of the chat), up to 3 of
 * `! # $ % & * + - . = ? ~ ^ | ; >`, or `""` for the word alone. Several in a list, up to 5.
 *
 * `""` needs the permission `commands.plain`: the bot asks for it by itself, and each group decides.
 */
export type Prefix = string | string[];

export interface Embed {
  title?: string;
  description?: string;
  /** `https://` only. */
  url?: string;
  /** `#RRGGBB`. */
  color?: string;
  author?: { name: string; url?: string; iconUrl?: string };
  fields?: { name: string; value: string; inline?: boolean }[];
  /** `https://` URL. */
  image?: string;
  /** `https://` URL. */
  thumbnail?: string;
  footer?: { text: string; iconUrl?: string };
  /** ISO 8601 date. */
  timestamp?: string;
}

/** A string is the content. At least one of `content`, `embeds` or `image` is required. */
export type Message =
  | string
  | {
      content?: string;
      embeds?: Embed[];
      /** PNG, JPEG, WebP or GIF up to 2 MB, as bytes or base64. */
      image?: Uint8Array | string;
      /** Id of a message of the same group. */
      replyTo?: string;
    };

export interface SentMessage {
  id: string;
  createdAt: string;
  repeated?: boolean;
}

export interface BotProfile {
  bot: {
    id: string;
    name: string;
    handle: string;
    description: string | null;
    avatar: string | null;
    prefix: string;
    visibility: "private" | "public";
    permissions: string[];
    commands: ({ name: string; prefixes?: string[] } & Omit<CommandDefinition, "prefix">)[];
    verified: boolean;
  };
  application: { id: string; name: string };
  installs: number;
  usage: { day: string; messages: number; images: number; bytes: number; commands: number };
  limits: { messagesPerMinute: number; messagesPerDay: number; imagesPerDay: number };
}

export interface BotGroup {
  id: string;
  name: string;
  photo: string | null;
  permissions: string[];
  installedAt: string;
  /** Only with `members.read`. */
  members?: number;
}

export interface BotMember {
  id: string;
  name: string;
  avatar: string | null;
  role: string;
}

export interface CommandOption {
  /** `a-z 0-9 _ -`, up to 32. */
  name: string;
  description?: string;
  /** `user` is the id of a person. Defaults to `string`; the last one takes the rest of the line. */
  type?: "string" | "integer" | "boolean" | "user";
  required?: boolean;
}

/** What people see of a command, and how they call it. */
export interface CommandDefinition {
  /** Up to 100 characters. */
  description?: string;
  /** Up to 10, in the order they are written. */
  options?: CommandOption[];
  /** By default, the one of the bot. */
  prefix?: Prefix;
}

/** A command somebody sent to the bot. */
export interface CommandContext {
  id: string;
  type: "slash" | "prefix";
  command: string;
  /** What was written before the name: `/`, `#`... or `""` for the word alone. */
  prefix: string;
  /** Values of its options. Without `/` people write freely: `{}` when the text does not fit them. */
  options: Record<string, any>;
  /** Words of a prefix command; `[]` for a slash one. */
  args: string[];
  content: string;
  user: { id: string; name: string };
  group: { id: string; name: string };
  createdAt: string;
  /** Answers the command; later calls send more messages to its group. */
  reply(message: Message): Promise<SentMessage>;
}

// Uint8Array.toBase64 is not in Node 22.
function base64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function bodyOf(message: Message) {
  const { image, ...rest } = typeof message === "string" ? { content: message } : message;
  return {
    ...rest,
    image: image instanceof Uint8Array ? base64(image) : image,
    // The same nonce on every attempt: the API does not post it twice.
    nonce: crypto.randomUUID(),
  };
}

const gatewayError = (message: string, code: number) =>
  new BoxMineError(message, { code, method: "GATEWAY", path: "/bot/v1/gateway" });
/** Code 0: nobody knows whether it arrived. */
const lost = () => gatewayError("Connection lost", 0);

type Handler = (context: CommandContext) => unknown;

/** What the bot asks through its connection, waiting for the answer. */
interface Asked {
  resolve(response: any): void;
  reject(error: Error): void;
  timer: ReturnType<typeof setTimeout>;
}

/** The API closes a connection that is silent for a minute. */
const BEAT_MS = 20_000;
/** People see the bot working for 15 seconds after each notice. */
const THINKING_MS = 10_000;
const FIRST_TRIES = 3;
const COMMAND_NAME = /^[a-z0-9_-]{1,32}$/;

export interface BotEvents {
  ready: (me: BotProfile) => unknown;
  /** Commands without a handler of their own. */
  command: Handler;
  error: (error: unknown, context?: CommandContext) => unknown;
  disconnect: () => unknown;
  reconnect: () => unknown;
}

/** A chat bot. It receives commands live and answers them. */
export class Bot {
  readonly #rest: Rest;
  readonly #token: string;
  readonly #timeout: number;
  readonly #prefix?: string[];
  readonly #commands = new Map<string, { definition: CommandDefinition; handler: Handler }>();
  readonly #asked = new Map<string, Asked>();
  readonly #listeners: { [E in keyof BotEvents]?: BotEvents[E][] } = {};
  #link?: Link;
  #listening = false;
  #starting?: Promise<void>;
  /** Ends the current run; present between start() and stop(). */
  #halt?: (reason: Error) => void;

  constructor({ token, baseUrl, timeout, prefix }: BotOptions) {
    this.#rest = new Rest({ token, baseUrl, timeout });
    this.#token = token;
    this.#timeout = timeout ?? 15_000;
    if (prefix !== undefined) this.#prefix = [prefix].flat();
  }

  /** The commands with a handler, to write a menu: only the ones with `/` have a list in the chat. */
  get commands(): (Omit<CommandDefinition, "prefix"> & { name: string; prefix: string[] })[] {
    return [...this.#commands].map(([name, { definition }]) => ({
      ...definition,
      name,
      prefix: [definition.prefix ?? this.#prefix ?? ["/", "!"]].flat(),
    }));
  }

  /** The commands are registered in BoxMine each time the bot connects. */
  command(name: string, handler: Handler): this;
  command(name: string, definition: CommandDefinition, handler: Handler): this;
  command(name: string, definition: CommandDefinition | Handler, handler?: Handler): this {
    this.#commands.set(
      name,
      typeof definition === "function"
        ? { definition: {}, handler: definition }
        : { definition, handler: handler as Handler },
    );
    return this;
  }

  on<E extends keyof BotEvents>(event: E, listener: BotEvents[E]): this {
    const list: BotEvents[E][] = this.#listeners[event] ?? [];
    list.push(listener);
    (this.#listeners as Record<string, unknown>)[event] = list;
    return this;
  }

  /** Resolves when the bot is listening; rejects if the token is not accepted. */
  start(): Promise<void> {
    if (!this.#starting) {
      const run: Promise<void> = this.#run().catch((error) => {
        // A later start() must not be stopped by the failure of this one.
        if (this.#starting === run) this.stop();
        throw error;
      });
      this.#starting = run;
    }
    return this.#starting;
  }

  stop(): void {
    this.#starting = undefined;
    const halt = this.#halt;
    this.#halt = undefined;
    halt?.(new Error("The bot was stopped"));
  }

  /** What the API accepts; the rest is told as an error. */
  #definitions() {
    if (!this.#commands.size) return undefined;
    const valid = [...this.#commands].filter(([name]) => COMMAND_NAME.test(name));
    return valid.map(([name, { definition }]) => ({
      name,
      description: definition.description,
      prefixes: definition.prefix === undefined ? undefined : [definition.prefix].flat(),
      options: definition.options?.map((o) => ({
        ...o,
        type: o.type ?? "string",
        description: o.description || o.name,
      })),
    }));
  }

  #run(): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      let last: string | undefined;
      let started = false;
      let failed = 0;
      let beat: ReturnType<typeof setInterval> | undefined;
      const down = () => {
        clearInterval(beat);
        for (const [id, { reject, timer }] of this.#asked) {
          clearTimeout(timer);
          this.#asked.delete(id);
          reject(lost());
        }
        if (this.#listening) {
          this.#listening = false;
          this.#emit("disconnect");
        }
      };
      /** It will not work again by itself. */
      const end = (error: Error) => {
        link.close();
        this.#link = undefined;
        this.#halt = undefined;
        this.#starting = undefined;
        down();
        if (started) this.#emit("error", error);
        else reject(error);
      };
      const link = new Link(`${this.#rest.baseUrl}/bot/v1/gateway`, {
        open: () => {
          const commands = this.#definitions();
          const prefixes = commands && this.#prefix;
          link.write({ op: "identify", token: this.#token, after: last, commands, prefixes });
          beat = setInterval(() => {
            link.write({ type: "activity_check_response", checkId: "beat" });
          }, BEAT_MS);
        },
        message: (message) => {
          if (message?.op === "ready") {
            last ??= message.cursor;
            failed = 0;
            link.settle();
            this.#listening = true;
            if (message.commandsError) this.#emit("error", new Error(message.commandsError));
            if (started) {
              this.#emit("reconnect");
              return;
            }
            started = true;
            resolve();
            for (const name of this.#commands.keys()) {
              if (!COMMAND_NAME.test(name)) {
                const reason = "use a-z 0-9 _ - and up to 32 characters";
                this.#emit("error", new Error(`/${name} was not registered: ${reason}`));
              }
            }
            this.#emit("ready", message.me);
          } else if (message?.op === "event" && (!last || message.event.id > last)) {
            // uuid v7: ids sort by time.
            last = message.event.id;
            this.#dispatch(message.event);
          } else if (message?.op === "result") {
            this.#answered(message);
          } else if (message?.op === "closed" && [401, 403].includes(message.code)) {
            end(gatewayError(message.message, message.code));
          }
        },
        down: () => {
          down();
          if (started || ++failed < FIRST_TRIES) return true;
          end(gatewayError("Could not connect", 0));
          return false;
        },
      });
      this.#link = link;
      this.#halt = (reason) => {
        link.close();
        this.#link = undefined;
        down();
        reject(reason);
      };
      link.connect();
    });
  }

  #answered({ id, code, message, response }: any): void {
    const asked = this.#asked.get(id);
    if (!asked) return;
    clearTimeout(asked.timer);
    this.#asked.delete(id);
    if (code >= 200 && code < 300) asked.resolve(response);
    else asked.reject(gatewayError(message ?? `Request failed (${code})`, code));
  }

  /** Through the connection of the bot; with the API when there is none, or it does not answer. */
  async #ask(request: object, method: string, path: string, body?: object): Promise<any> {
    try {
      return await new Promise((resolve, reject) => {
        const id = crypto.randomUUID();
        if (!this.#listening || !this.#link?.write({ ...request, message: body, id })) {
          reject(lost());
          return;
        }
        const timer = setTimeout(() => {
          this.#asked.delete(id);
          reject(lost());
        }, this.#timeout);
        this.#asked.set(id, { resolve, reject, timer });
      });
    } catch (error) {
      // A 429 was not processed; the API says how long to wait. The nonce keeps the rest from being sent twice.
      const { code } = error as BoxMineError;
      if (code !== 0 && code !== 429) throw error;
      return this.#rest.request(method, path, { body, retry: true });
    }
  }

  me(): Promise<BotProfile> {
    return this.#rest.request("GET", "/bot/v1/me");
  }

  async groups(): Promise<BotGroup[]> {
    const response = await this.#rest.request("GET", "/bot/v1/groups");
    return response.groups;
  }

  /** Requires `members.read` in the group. */
  async members(groupId: string): Promise<BotMember[]> {
    const path = `/bot/v1/groups/${segment(groupId)}/members`;
    const response = await this.#rest.request("GET", path);
    return response.members;
  }

  async send(groupId: string, message: Message): Promise<SentMessage> {
    const path = `/bot/v1/groups/${segment(groupId)}/messages`;
    return this.#ask({ op: "send", groupId }, "POST", path, bodyOf(message));
  }

  /** Deletes a message the bot sent. */
  async deleteMessage(groupId: string, messageId: string): Promise<void> {
    const path = `/bot/v1/groups/${segment(groupId)}/messages/${segment(messageId)}`;
    await this.#ask({ op: "delete", groupId, messageId }, "DELETE", path);
  }

  async #dispatch(event: any): Promise<void> {
    let answered = !!event.answered;
    const context: CommandContext = {
      id: event.id,
      type: event.type,
      command: event.command,
      prefix: event.payload?.prefix ?? (event.type === "slash" ? "/" : ""),
      options: event.payload?.options ?? {},
      args: event.payload?.args ?? [],
      content: event.payload?.content ?? "",
      user: { id: event.user.id, name: event.user.name },
      group: { id: event.groupId, name: event.group },
      createdAt: event.createdAt,
      reply: async (message) => {
        if (answered) {
          return this.send(event.groupId, message);
        }
        answered = true;
        try {
          const path = `/bot/v1/interactions/${segment(event.id)}/respond`;
          return await this.#ask({ op: "reply", eventId: event.id }, "POST", path, bodyOf(message));
        } catch (error) {
          answered = false;
          throw error;
        }
      },
    };
    // The group already sees that the bot has it: this is for the ones that take longer.
    const working = setInterval(() => {
      if (!answered) this.#link?.write({ op: "thinking", eventId: event.id });
    }, THINKING_MS);
    try {
      const own = this.#commands.get(context.command);
      if (own) {
        await own.handler(context);
      } else {
        for (const listener of this.#listeners.command ?? []) await listener(context);
      }
    } catch (error) {
      this.#emit("error", error, context);
    } finally {
      clearInterval(working);
    }
  }

  async #emit<E extends keyof BotEvents>(event: E, ...args: Parameters<BotEvents[E]>) {
    const listeners = (this.#listeners[event] ?? []) as ((...a: unknown[]) => unknown)[];
    if (event === "error" && !listeners.length) {
      const [error] = args as unknown[];
      console.error(error instanceof Error ? error.message : String(error));
    }
    for (const listener of listeners) {
      try {
        await listener(...args);
      } catch (error) {
        if (event === "error") {
          console.error(error instanceof Error ? error.message : String(error));
        } else {
          this.#emit("error", error);
        }
      }
    }
  }
}

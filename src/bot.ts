import { Live } from "./live.js";
import { Rest, type RestOptions, segment } from "./rest.js";

export interface BotOptions extends Omit<RestOptions, "token"> {
  /** Bot token (`bmb_...`). */
  token: string;
}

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
    commands: any[];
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

/** A command somebody sent to the bot. */
export interface CommandContext {
  id: string;
  type: "slash" | "prefix";
  command: string;
  /** Options of a slash command; `{}` for a prefix one. */
  options: Record<string, any>;
  /** Words of a prefix command; `[]` for a slash one. */
  args: string[];
  content: string;
  user: { id: string; name: string };
  group: { id: string; name: string };
  createdAt: string;
  /** Answers in the group of the command. */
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

type Handler = (context: CommandContext) => unknown;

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
  readonly #live: Live;
  readonly #commands = new Map<string, Handler>();
  readonly #listeners: { [E in keyof BotEvents]?: BotEvents[E][] } = {};
  #starting?: Promise<void>;
  /** Ends the current run; present between start() and stop(). */
  #halt?: (reason: Error) => void;

  constructor({ token, baseUrl, timeout }: BotOptions) {
    this.#rest = new Rest({ token, baseUrl, timeout });
    this.#live = new Live(this.#rest.baseUrl, token);
  }

  command(name: string, handler: Handler): this {
    this.#commands.set(name, handler);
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

  async #run(): Promise<void> {
    let stopped: Error | undefined;
    this.#halt = (reason) => {
      stopped = reason;
    };
    const me = await this.me();
    if (stopped) {
      throw stopped;
    }
    await new Promise<void>((resolve, reject) => {
      let last: string | undefined;
      let listening = false;
      let started = false;
      const down = () => {
        if (listening) {
          listening = false;
          this.#emit("disconnect");
        }
      };
      const stop = this.#live.subscribe(
        "/bot/v1/live",
        {
          onData: (data) => {
            if (data?.type === "ready") {
              last ??= data.cursor;
              listening = true;
              if (started) {
                this.#emit("reconnect");
              } else {
                started = true;
                resolve();
                this.#emit("ready", me);
              }
            } else if (data?.type === "event" && (!last || data.event.id > last)) {
              // uuid v7: ids sort by time.
              last = data.event.id;
              this.#dispatch(data.event);
            }
          },
          onDown: down,
          onError: (error, ended) => {
            if (!ended) {
              // A token change or the API ending the view: only worth a new subscription.
              if (error.message !== "Stream closed") this.#emit("error", error);
              return;
            }
            this.#halt = undefined;
            this.#starting = undefined;
            if (started) {
              this.#emit("error", error);
              down();
            } else {
              reject(error);
            }
          },
        },
        () => (last ? { after: last } : undefined),
      );
      this.#halt = (reason) => {
        stop();
        reject(reason);
      };
    });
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
    return this.#post(`/bot/v1/groups/${segment(groupId)}/messages`, message);
  }

  /** Deletes a message the bot sent. */
  async deleteMessage(groupId: string, messageId: string): Promise<void> {
    const path = `/bot/v1/groups/${segment(groupId)}/messages/${segment(messageId)}`;
    await this.#rest.request("DELETE", path);
  }

  #post(path: string, message: Message): Promise<SentMessage> {
    const { image, ...rest } = typeof message === "string" ? { content: message } : message;
    const body = {
      ...rest,
      image: image instanceof Uint8Array ? base64(image) : image,
      // The same nonce on every attempt: the API does not post it twice.
      nonce: crypto.randomUUID(),
    };
    return this.#rest.request("POST", path, { body, retry: true });
  }

  async #dispatch(event: any): Promise<void> {
    let answered = !!event.answered;
    const context: CommandContext = {
      id: event.id,
      type: event.type,
      command: event.command,
      options: event.payload?.options ?? {},
      args: event.payload?.args ?? [],
      content: event.payload?.content ?? "",
      user: { id: event.user.id, name: event.user.name },
      group: { id: event.groupId, name: event.group },
      createdAt: event.createdAt,
      reply: async (message) => {
        if (!event.interactionId || answered) {
          return this.send(event.groupId, message);
        }
        answered = true;
        try {
          const path = `/bot/v1/interactions/${segment(event.interactionId)}/respond`;
          return await this.#post(path, message);
        } catch (error) {
          answered = false;
          throw error;
        }
      },
    };
    try {
      const own = this.#commands.get(context.command);
      if (own) {
        await own(context);
      } else {
        for (const listener of this.#listeners.command ?? []) await listener(context);
      }
    } catch (error) {
      this.#emit("error", error, context);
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

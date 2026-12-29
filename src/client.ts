import { Resources, Servers } from "./generated.js";
import { Live } from "./live.js";
import { type BoxMineError, type RequestOptions, Rest, type RestOptions, segment } from "./rest.js";

export interface BoxMineOptions extends Omit<RestOptions, "token"> {
  /** API key, created in https://boxmineworld.com/api-keys. */
  apiKey: string;
}

/** Consumption of a server: bytes, percent of one core and milliseconds. */
export interface ServerStats {
  type: "stats";
  status: string;
  cpu: number;
  memory: number;
  disk: number;
  disk_limit: number;
  network: { rx_bytes: number; tx_bytes: number };
  uptime: number;
}

export interface ConsoleHandlers {
  /** Console text, with its ANSI colours. */
  onLine(line: string): void;
  /** Problems of the view. After "Access denied" or "Server not found" (and 401) it stops. */
  onError?(error: BoxMineError): void;
}

function report(onError: ((error: BoxMineError) => void) | undefined) {
  return (error: BoxMineError, ended: boolean) => {
    if (onError) {
      onError(error);
    } else if (ended) {
      console.error(error.message);
    }
  };
}

class LiveServers extends Servers {
  readonly #live: Live;

  constructor(rest: Rest, live: Live) {
    super(rest);
    this.#live = live;
  }

  /** Live console of a server. Returns a function that stops it. Permission: `servers.read`. */
  console(id: string, { onLine, onError }: ConsoleHandlers): () => void {
    return this.#live.subscribe(`/client/servers/${segment(id)}/console`, {
      onData: (data) => {
        if (data?.type === "log") {
          onLine(data.message);
        }
      },
      onError: report(onError),
    });
  }

  /** Live consumption of a server. Returns a function that stops it. Permission: `servers.read`. */
  stats(
    id: string,
    onStats: (stats: ServerStats) => void,
    onError?: (error: BoxMineError) => void,
  ): () => void {
    return this.#live.subscribe(`/client/servers/${segment(id)}/stats`, {
      onData: (data) => {
        if (data?.type === "stats") {
          onStats(data);
        }
      },
      onError: report(onError),
    });
  }

  /** Console lines as an async iterator; leaving the loop stops it. Permission: `servers.read`. */
  async *lines(id: string): AsyncGenerator<string, void, undefined> {
    // shortcut: the queue has no limit; bound it if a slow consumer ever matters.
    const queue: string[] = [];
    let end: { error?: BoxMineError } | undefined;
    let wake = () => {};
    const finish = (error?: BoxMineError) => {
      end = { error };
      wake();
    };
    const stop = this.#live.subscribe(`/client/servers/${segment(id)}/console`, {
      onData: (data) => data?.type === "log" && (queue.push(data.message), wake()),
      onError: (error, ended) => ended && finish(error),
      onClose: () => finish(),
    });
    try {
      while (queue.length || !end) {
        if (queue.length) yield queue.shift()!;
        else await new Promise<void>((resolve) => (wake = resolve));
      }
      if (end.error) throw end.error;
    } finally {
      stop();
    }
  }
}

/** Your BoxMine account: every route of the API, grouped by resource, and the live views. */
export class BoxMine extends Resources {
  override readonly servers: LiveServers;
  readonly #rest: Rest;
  readonly #live: Live;

  constructor({ apiKey, baseUrl, timeout }: BoxMineOptions) {
    const rest = new Rest({ token: apiKey, baseUrl, timeout });
    super(rest);
    this.#rest = rest;
    this.#live = new Live(rest.baseUrl, apiKey);
    this.servers = new LiveServers(rest, this.#live);
  }

  /** Any route of the API, for those this version does not know yet. */
  request<T = any>(method: string, path: string, options?: RequestOptions): Promise<T> {
    return this.#rest.request<T>(method, path, options);
  }

  /** Stops every live view. */
  close(): void {
    this.#live.close();
  }
}

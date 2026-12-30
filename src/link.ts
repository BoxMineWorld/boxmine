// Connection states, timeouts, resume and backoff follow the design of the Hedystia shard (see LICENSE).

const OPEN_TIMEOUT = 10_000;
/** Something comes at least every 30 s, so a longer silence is a dead connection. */
const SILENCE_TIMEOUT = 90_000;

export const backoff = (tries: number) =>
  Math.min(30_000, 1000 * 2 ** tries * (1 + Math.random() / 2));

export interface LinkEvents {
  open(): void;
  message(message: any): void;
  /** Returns whether to connect again. */
  down(): boolean;
}

/** One WebSocket that is opened again when it falls. */
export class Link {
  readonly #url: string;
  readonly #on: LinkEvents;
  #socket?: WebSocket;
  #timer?: ReturnType<typeof setTimeout>;
  #reconnect?: ReturnType<typeof setTimeout>;
  #tries = 0;

  constructor(url: string, on: LinkEvents) {
    this.#url = url.replace(/^http/, "ws");
    this.#on = on;
  }

  /** Neither connected nor about to. */
  get idle(): boolean {
    return !this.#socket && !this.#reconnect;
  }

  connect(): void {
    this.#reconnect = undefined;
    const socket = new WebSocket(this.#url);
    this.#socket = socket;
    this.#arm(socket, OPEN_TIMEOUT);
    socket.onopen = () => {
      if (socket !== this.#socket) return;
      this.#arm(socket, SILENCE_TIMEOUT);
      this.#on.open();
    };
    socket.onmessage = (event) => {
      if (socket !== this.#socket) return;
      this.#arm(socket, SILENCE_TIMEOUT);
      let message: any;
      try {
        message = JSON.parse(String(event.data));
      } catch {
        return;
      }
      this.#on.message(message);
    };
    socket.onclose = () => this.#drop(socket);
    socket.onerror = () => this.#drop(socket);
  }

  /** False when it could not go out. */
  write(message: object): boolean {
    if (this.#socket?.readyState !== WebSocket.OPEN) return false;
    this.#socket.send(JSON.stringify(message));
    return true;
  }

  /** It works: the next fall starts counting again. */
  settle(): void {
    this.#tries = 0;
  }

  close(): void {
    const socket = this.#socket;
    this.#socket = undefined;
    clearTimeout(this.#timer);
    clearTimeout(this.#reconnect);
    this.#reconnect = undefined;
    socket?.close();
  }

  #arm(socket: WebSocket, ms: number): void {
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => this.#drop(socket), ms);
  }

  #drop(socket: WebSocket): void {
    if (socket !== this.#socket) return;
    this.close();
    // Its owner may have connected again while being told.
    if (this.#on.down() && this.idle) {
      this.#reconnect = setTimeout(() => this.connect(), backoff(this.#tries++));
    }
  }
}

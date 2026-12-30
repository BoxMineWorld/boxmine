import { backoff, Link } from "./link.js";
import { BoxMineError } from "./rest.js";

export interface Listener {
  onData(data: any): void;
  /** `ended`: the subscription will not be tried again. */
  onError?(error: BoxMineError, ended: boolean): void;
  onOpen?(): void;
  /** The view stopped receiving and will be subscribed again. */
  onDown?(): void;
  /** The whole connection was closed by its owner. */
  onClose?(): void;
}

interface Subscription {
  path: string;
  /** Asked again on every (re)subscription. */
  query?: () => Record<string, string> | undefined;
  listeners: Set<Listener>;
  /** Set while the server knows about the subscription. */
  id?: string;
  timer?: ReturnType<typeof setTimeout>;
  tries: number;
}

/** What the data of a view says when it will never work. */
const FATAL_MESSAGES: Record<string, number> = { "Access denied": 403, "Server not found": 404 };

/** A callback of the user must not break the connection. */
function safely(callback: () => void): void {
  try {
    callback();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
  }
}

export class Live {
  readonly #token: string;
  readonly #subscriptions = new Set<Subscription>();
  readonly #link: Link;

  constructor(baseUrl: string, token: string) {
    this.#token = token;
    this.#link = new Link(`${baseUrl}/ws`, {
      open: () => {
        for (const subscription of this.#subscriptions) this.#send(subscription);
      },
      message: (message) => this.#receive(message),
      down: () => this.#down(),
    });
  }

  /** Returns a function that stops. `query` is asked again on every (re)subscription. */
  subscribe(path: string, listener: Listener, query?: Subscription["query"]): () => void {
    // The server keys subscriptions by path: two of the same one would silence each other.
    let found = [...this.#subscriptions].find((s) => s.path === path);
    if (!found) {
      found = { path, query, listeners: new Set(), tries: 0 };
      this.#subscriptions.add(found);
    }
    const subscription = found;
    subscription.listeners.add(listener);
    if (this.#link.idle) {
      this.#link.connect();
    } else if (!subscription.id && !subscription.timer) {
      this.#send(subscription);
    }
    return () => {
      if (subscription.listeners.delete(listener) && !subscription.listeners.size) {
        this.#remove(subscription);
      }
    };
  }

  close(): void {
    const all = [...this.#subscriptions];
    this.#subscriptions.clear();
    for (const subscription of all) {
      clearTimeout(subscription.timer);
      this.#each(subscription, (l) => l.onClose?.());
    }
    this.#link.close();
  }

  #each(subscription: Subscription, run: (listener: Listener) => void): void {
    for (const listener of [...subscription.listeners]) {
      safely(() => run(listener));
    }
  }

  /** The connection is lost; it comes back if somebody still listens. */
  #down(): boolean {
    for (const subscription of this.#subscriptions) {
      clearTimeout(subscription.timer);
      subscription.timer = undefined;
      subscription.id = undefined;
      this.#each(subscription, (l) => l.onDown?.());
    }
    return this.#subscriptions.size > 0;
  }

  #send(subscription: Subscription): void {
    subscription.timer = undefined;
    const id = crypto.randomUUID();
    const sent = this.#link.write({
      type: "subscribe",
      path: subscription.path,
      query: subscription.query?.(),
      headers: { Authorization: `Bearer ${this.#token}` },
      subscriptionId: id,
    });
    if (!sent) return;
    subscription.id = id;
    this.#each(subscription, (l) => l.onOpen?.());
  }

  #unsubscribe(subscription: Subscription): void {
    if (subscription.id) {
      this.#link.write({
        type: "unsubscribe",
        path: subscription.path,
        subscriptionId: subscription.id,
      });
      subscription.id = undefined;
    }
  }

  #remove(subscription: Subscription): void {
    if (!this.#subscriptions.delete(subscription)) {
      return;
    }
    clearTimeout(subscription.timer);
    this.#unsubscribe(subscription);
    if (!this.#subscriptions.size) {
      this.#link.close();
      this.#link.settle();
    }
  }

  #fail(subscription: Subscription, message: string, code: number, fatal: boolean): void {
    const { path } = subscription;
    const error = new BoxMineError(message, { code, method: "SUBSCRIBE", path });
    if (fatal) {
      this.#each(subscription, (l) => l.onError?.(error, true));
      this.#remove(subscription);
      return;
    }
    // The server is done with this subscription although the socket stays open.
    this.#unsubscribe(subscription);
    subscription.timer = setTimeout(() => this.#send(subscription), backoff(subscription.tries++));
    this.#each(subscription, (l) => {
      l.onDown?.();
      l.onError?.(error, false);
    });
  }

  #receive(message: any): void {
    if (message?.type === "activity_check") {
      this.#link.write({ type: "activity_check_response", checkId: message.checkId });
      return;
    }
    const subscription = [...this.#subscriptions].find(
      (s) =>
        s.id &&
        (message?.subscriptionId ? s.id === message.subscriptionId : s.path === message?.path),
    );
    if (!subscription) {
      return;
    }
    const { error, data } = message;
    if (error) {
      const code = Number(error.code) || 500;
      const fatal = code === 401 || code === 403 || code === 404;
      this.#fail(subscription, String(error.message ?? "Subscription failed"), code, fatal);
    } else if (data?.type === "error") {
      const reason = String(data.message ?? "Subscription failed");
      const code = FATAL_MESSAGES[reason];
      this.#fail(subscription, reason, code ?? 500, code !== undefined);
    } else {
      subscription.tries = 0;
      this.#link.settle();
      this.#each(subscription, (l) => l.onData(data));
    }
  }
}

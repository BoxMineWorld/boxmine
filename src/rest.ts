/** Error answered by the API, or a request that never got an answer (`code` 0). */
export class BoxMineError extends Error {
  override name = "BoxMineError";
  /** Status code of the API (400, 401, 403, 404, 429...). */
  readonly code: number;
  /** Machine-readable reason, when the API gives one. */
  readonly error?: string;
  readonly method: string;
  readonly path: string;

  constructor(
    message: string,
    info: { code: number; error?: string; method: string; path: string },
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.code = info.code;
    this.error = info.error;
    this.method = info.method;
    this.path = info.path;
  }
}

export interface RestOptions {
  token: string;
  /** Defaults to `https://api.boxmineworld.com`. */
  baseUrl?: string;
  /** Milliseconds for each attempt. Defaults to 30000. */
  timeout?: number;
}

export interface RequestOptions {
  query?: object;
  body?: unknown;
  /** The request is safe to send twice, so network failures may repeat it. GET always is. */
  retry?: boolean;
}

/** One path value, so that it cannot change which route is called. */
export function segment(value: string): string {
  if (typeof value !== "string" || value === "" || value === "." || value === "..") {
    throw new TypeError(`Invalid path value: ${JSON.stringify(value)}`);
  }
  return encodeURIComponent(value);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class Rest {
  readonly baseUrl: string;
  readonly #token: string;
  readonly #timeout: number;

  constructor({ token, baseUrl = "https://api.boxmineworld.com", timeout = 30_000 }: RestOptions) {
    // fetch quotes a bad header value in its own error, which would print the token.
    if (typeof token !== "string" || !/^[\x21-\x7e]+$/.test(token)) {
      throw new TypeError("Missing or malformed token");
    }
    const url = new URL(baseUrl);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) {
      throw new TypeError("baseUrl must use https (http only for localhost)");
    }
    if (url.username || url.password || url.search || url.hash) {
      throw new TypeError("baseUrl must not carry credentials, a query or a fragment");
    }
    this.baseUrl = url.href.replace(/\/+$/, "");
    this.#token = token;
    this.#timeout = timeout;
  }

  async request<T = any>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    if (!path.startsWith("/")) {
      throw new TypeError("path must start with /");
    }
    const verb = method.toUpperCase();
    const url = new URL(this.baseUrl + path);
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
    const headers: Record<string, string> = { Authorization: `Bearer ${this.#token}` };
    let body: string | undefined;
    if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(options.body);
    }
    const repeatable = verb === "GET" || options.retry === true;
    let limited = 0;
    let failed = 0;

    for (;;) {
      let response: Response;
      let payload: any;
      let bytes: Uint8Array | undefined;
      try {
        response = await fetch(url, {
          method: verb,
          headers,
          body,
          redirect: "error",
          signal: AbortSignal.timeout(this.#timeout),
        });
        if (response.headers.get("content-type")?.includes("json")) {
          payload = await response.json();
        } else {
          bytes = new Uint8Array(await response.arrayBuffer());
        }
      } catch (cause) {
        if (repeatable && failed < 3) {
          await sleep(500 * 2 ** failed++);
          continue;
        }
        const timedOut = (cause as Error)?.name === "TimeoutError";
        throw new BoxMineError(
          timedOut ? "Request timed out" : "Network request failed",
          { code: 0, method: verb, path },
          { cause },
        );
      }

      const code: number = typeof payload?.code === "number" ? payload.code : response.status;
      if (code >= 200 && code < 300) {
        return (bytes ?? payload?.response) as T;
      }
      // A 429 was not processed, so any method can be sent again.
      if (code === 429 && limited < 3) {
        const after = Number(response.headers.get("retry-after") ?? Number.NaN);
        // A long wait is for the caller to decide, not to sleep through.
        if (!(after > 60)) {
          await sleep(after >= 0 ? after * 1000 : 2000 * 2 ** limited);
          limited++;
          continue;
        }
      }
      if (code >= 500 && verb === "GET" && failed < 3) {
        await sleep(500 * 2 ** failed++);
        continue;
      }
      throw new BoxMineError(payload?.message ?? payload?.error ?? `Request failed (${code})`, {
        code,
        error: typeof payload?.error === "string" ? payload.error : undefined,
        method: verb,
        path,
      });
    }
  }
}

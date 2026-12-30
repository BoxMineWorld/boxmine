/** A fake BoxMine API: REST routes answered by `handle`, and the live WebSocket. */
export type Handle = (request: Request, url: URL) => Response | Promise<Response>;

export function fakeApi(handle: Handle = () => ok()) {
  const frames: any[] = [];
  const sockets = new Set<any>();
  let connections = 0;
  let onSubscribe: (frame: any, send: (data: object) => void) => void = () => {};
  let onBot: (frame: any, send: (data: object) => void) => void = () => {};
  const server = Bun.serve({
    port: 0,
    fetch(request, server) {
      const url = new URL(request.url);
      if (url.pathname === "/ws" || url.pathname === "/bot/v1/gateway") {
        return server.upgrade(request, { data: undefined })
          ? undefined
          : new Response(null, { status: 400 });
      }
      return handle(request, url);
    },
    websocket: {
      open(ws) {
        connections++;
        sockets.add(ws);
      },
      close(ws) {
        sockets.delete(ws);
      },
      message(ws, raw) {
        const frame = JSON.parse(String(raw));
        frames.push(frame);
        if (frame.op) onBot(frame, (message) => ws.send(JSON.stringify(message)));
        if (frame.type === "subscribe") {
          const { path, subscriptionId } = frame;
          onSubscribe(frame, (message) =>
            ws.send(JSON.stringify({ path, subscriptionId, ...message })),
          );
        }
      },
    },
  });
  return {
    url: `http://localhost:${server.port}`,
    frames,
    subscriptions: () => frames.filter((f) => f.type === "subscribe"),
    connections: () => connections,
    onSubscribe(callback: typeof onSubscribe) {
      onSubscribe = callback;
    },
    /** What a bot says through its connection. */
    said: (op: string) => frames.filter((f) => f.op === op),
    onBot(callback: typeof onBot) {
      onBot = callback;
    },
    push(message: object) {
      for (const ws of sockets) ws.send(JSON.stringify(message));
    },
    cut() {
      for (const ws of sockets) ws.close();
    },
    stop: () => server.stop(true),
  };
}

/** The envelope of the API: the real code goes in the body. */
export function ok(response?: unknown, code = 200, extra: object = {}, init?: ResponseInit) {
  return Response.json({ code, response, ...extra }, init);
}

export async function until(done: () => boolean, ms = 6000) {
  const end = Date.now() + ms;
  while (!done()) {
    if (Date.now() > end) throw new Error("Condition never met");
    await Bun.sleep(10);
  }
}

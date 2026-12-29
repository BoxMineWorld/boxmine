import { beforeAll, expect, test } from "bun:test";
import { fakeApi } from "./helpers";

const root = new URL("..", import.meta.url).pathname.replace(/^\/(\w:)/, "$1");

async function run(command: string[]) {
  const child = Bun.spawn(command, { cwd: root, stdout: "pipe", stderr: "pipe" });
  const [out, error, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  if (code !== 0) throw new Error(`${command.join(" ")}\n${out}${error}`);
  if (/Warning/.test(error)) throw new Error(error);
  return out;
}

beforeAll(() => run([process.execPath, "run", "build"]).then(() => {}), 120_000);

/** Loads the package, reads one console line from the fake server and closes. */
const body = `
const bm = new BoxMine({ apiKey: "boxk_k", baseUrl: process.argv[1] });
for await (const line of bm.servers.lines("s")) { console.log(typeof Bot, line); break; }
`;

test("node imports and requires dist", async () => {
  const api = fakeApi();
  api.onSubscribe((_, send) => send({ data: { type: "log", message: "ok" } }));
  const esm = `import { Bot, BoxMine } from "boxmine";${body}`;
  const cjs = `const { Bot, BoxMine } = require("boxmine");(async () => {${body}})();`;
  try {
    expect(await run(["node", "--input-type=module", "-e", esm, api.url])).toBe("function ok\n");
    expect(await run(["node", "--input-type=commonjs", "-e", cjs, api.url])).toBe("function ok\n");
  } finally {
    api.stop();
  }
}, 30_000);

test("the package holds only dist, README, LICENSE and package.json", async () => {
  const npm = Bun.which("npm")!;
  const [pack] = JSON.parse(await run([npm, "pack", "--dry-run", "--json", "--ignore-scripts"]));
  const files: string[] = pack.files.map((f: { path: string }) => f.path);
  expect(files.filter((f) => !f.startsWith("dist/")).sort()).toEqual([
    "LICENSE",
    "README.md",
    "package.json",
  ]);
  expect(files).toContain("dist/index.js");
  expect(files).toContain("dist/index.d.ts");
}, 60_000);

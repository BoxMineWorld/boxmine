# boxmine

Librería oficial de la API de [BoxMine World](https://boxmineworld.com): maneja tu cuenta, tus servidores y tus MVPS con una clave de API, y escribe bots de chat. Sin dependencias. Node.js 22.12 o superior, Bun y Deno; módulo ES (también funciona con `require`) con tipos de TypeScript.

Guía completa: https://docs.boxmineworld.com/docs/api/libreria

## Instalación

```bash
npm install boxmine
```

## Tu cuenta, con una clave de API

Crea la clave en https://boxmineworld.com/api-keys y guárdala en una variable de entorno; no la pongas en el código.

```js
import { readFile } from "node:fs/promises";
import { BoxMine } from "boxmine";

const boxmine = new BoxMine({ apiKey: process.env.BOXMINE_KEY });

const { servers } = await boxmine.servers.list({ page: 1 });
const { id } = servers[0];

// Encender
await boxmine.servers.power(id, { action: "start" });

// Subir un archivo: en `files.upload`, `content` va en base64 (en `files.write` es texto)
const jar = await readFile("MiPlugin.jar");
await boxmine.files.upload(id, { path: "/plugins/MiPlugin.jar", content: jar.toString("base64") });

// Consola en vivo
const stop = boxmine.servers.console(id, {
  onLine: (line) => process.stdout.write(line),
  onError: (error) => console.error(error.message),
});
// stop() deja de escuchar; boxmine.close() cierra todo.
```

También hay `boxmine.servers.stats(id, onStats)` y `for await (const line of boxmine.servers.lines(id))`.

Cada ruta de la API es un método: `apiKey`, `account`, `notifications`, `servers`, `network`, `files`, `backups`, `schedules`, `databases`, `domains`, `serverUsers`, `mvpsUsers`, `content`, `mvps`, `mvpsServices`, `billing`, `games`, `mineshop`, `social`, `community` y `apps` (plantillas de bots que se alojan en un servidor). Para una ruta nueva: `boxmine.request("GET", "/client/...")`.

Las descargas (`files.download`, `backups.download`) devuelven `{ filename, content }` con el contenido en base64; una copia grande trae en su lugar `url`, una dirección de un solo uso.

## Bots de chat

El token (`bmb_…`) se genera en la web, en la ficha del bot. Solo necesitas ese token, no una clave API.

El bot usa una sola conexión WebSocket (`/bot/v1/gateway`) para todo: por ella llegan los comandos y salen las respuestas. Si se corta, se conecta otra vez solo y no pierde ningún comando; si no hay conexión, las respuestas van por HTTP. No hay nada que configurar. Los comandos se registran solos cuando el bot se conecta; no hay que copiar ningún JSON a su página.

```js
import { Bot } from "boxmine";

const bot = new Bot({ token: process.env.BOXMINE_BOT_TOKEN });

bot.command("ping", (ctx) => ctx.reply("pong"));

bot.command(
  "roll",
  {
    description: "Tira un dado",
    options: [{ name: "caras", type: "integer", description: "Cuántas caras" }],
  },
  async (ctx) => {
    const caras = Number(ctx.options.caras ?? 6);
    return ctx.reply(`${1 + Math.floor(Math.random() * caras)} (d${caras})`);
  },
);

bot.on("ready", (me) => console.log(`Listo: ${me.bot.name}`));
bot.on("command", (ctx) => ctx.reply(`No conozco ${ctx.command}`)); // los que no tienen función propia
bot.on("error", (error) => console.error(error.message));
bot.on("disconnect", () => console.log("Sin conexión"));
bot.on("reconnect", () => console.log("Conectado otra vez"));

await bot.start();
```

Los tipos de opción son `string`, `integer`, `boolean` y `user`; con `required: true` la opción es obligatoria. 

Cada comando dice con qué se llama. Sin decir nada, con `/` y `!`:

```js
const bot = new Bot({ token, prefix: ["/", "!"] }); // el de los comandos que no dicen otro

bot.command("ola", { prefix: "#" }, (ctx) => ctx.reply("¡Ola!")); // #ola
bot.command("olita", { prefix: ["!", "."] }, (ctx) => ctx.reply("~")); // !olita y .olita
bot.command("buenas", { prefix: "" }, (ctx) => ctx.reply("¡Buenas!")); // la palabra sola
bot.command("menu", { description: "Todo lo que hago" }, (ctx) =>
  ctx.reply(bot.commands.map((c) => `${c.prefix[0]}${c.name}  ${c.description ?? ""}`).join("\n")),
);
```

Solo los de `/` salen en la lista del chat, así que ofrece un comando de menú para los demás. `""` pide el permiso `commands.plain`: cada grupo decide si lo concede. `ctx.prefix` dice con qué lo llamaron.

Mientras un comando se ejecuta, la gente ve que el bot trabaja en él hasta que responde con `ctx.reply`.

Tras un corte, el bot recibe los comandos que se perdió, una sola vez. Los anteriores al arranque se ignoran. Además: `bot.me()`, `bot.groups()`, `bot.members(groupId)`, `bot.send(groupId, mensaje)`, `bot.deleteMessage(groupId, messageId)` y `bot.stop()`.

Un mensaje es un texto o `{ content?, embeds?, image?, replyTo? }` (`image`: bytes o base64).

## Errores

Cualquier respuesta que no sea 2xx lanza `BoxMineError` con `code`, `message`, `error` (si la API lo da), `method` y `path`. `code` es 0 si no hubo respuesta. Los 429 se reintentan solos (3 veces; si `Retry-After` pide más de 60 s se lanza al momento); los fallos de red y los 5xx solo en `GET`, y en los envíos del bot los fallos de red.

```js
import { BoxMineError } from "boxmine";

try {
  await boxmine.servers.get("no-existe");
} catch (error) {
  if (error instanceof BoxMineError) console.error(error.code, error.message);
}
```

## Licencia

MIT. El diseño de la conexión en vivo sigue el del [cliente de Hedystia](https://github.com/Hedystia/Client) (MIT); ver `LICENSE`.

---

## English

Official library of the BoxMine World API. Zero dependencies; Node.js 22.12+, Bun and Deno. `files.upload` takes base64 `content`, `files.write` plain text.

- `new BoxMine({ apiKey })`: every route of the client API as `resource.method`, plus live `servers.console`, `servers.stats` and `servers.lines`.
- `new Bot({ token })`: chat bots with `command()`, `on()`, `start()` and `stop()`. Only the bot token is needed, no API key. The bot uses one two-way WebSocket (`/bot/v1/gateway`) for everything: commands arrive and answers go out through it. If it is cut, it reconnects by itself and loses no command; if there is no connection, answers go by HTTP. Nothing to configure. Commands are registered by themselves when the bot connects; nobody copies JSON to the bot's page.
- Commands: `bot.command("ping", (ctx) => ctx.reply("pong"))` and `bot.command("roll", { description: "Roll a die", options: [{ name: "caras", type: "integer", description: "How many sides" }] }, async (ctx) => { ... ctx.options.caras ... })`. Option types: `string`, `integer`, `boolean`, `user`; `required: true` makes an option required. Each command says how it is called with `prefix`: `/` (listed in the chat), up to 3 signs like `#` or `!`, `""` for the word alone (each group has to grant `commands.plain`), or a list of them; `new Bot({ prefix })` is the default and `/` plus `!` without it. `ctx.prefix` is the one used and `bot.commands` lists them, for a menu. While a command runs, people see that the bot is working on it until `ctx.reply`.
- `on()` listens to `ready`, `command`, `error`, `disconnect` and `reconnect`.
- Failures throw `BoxMineError`.

The live connection follows the design of Hedystia's WebSocket shard (MIT, see `LICENSE`). Guide: https://docs.boxmineworld.com/docs/api/libreria

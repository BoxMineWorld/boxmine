// Writes src/generated.ts from openapi.json and the names in ./names.ts.
import spec from "../openapi.json" with { type: "json" };
import { names } from "./names";

const key = (name: string) => (/^[A-Za-z_$][\w$]*$/.test(name) ? name : JSON.stringify(name));
const pascal = (name: string) => name[0]!.toUpperCase() + name.slice(1);

/** TypeScript for a JSON schema; `any` for what the reference leaves open. */
function type(schema: any): string {
  if (!schema) return "any";
  if ("const" in schema) return JSON.stringify(schema.const);
  if (schema.enum) return schema.enum.map((v: unknown) => JSON.stringify(v)).join(" | ");
  const union = schema.anyOf ?? schema.oneOf;
  if (union) return [...new Set(union.map(type))].join(" | ");
  switch (schema.type) {
    case "string":
    case "boolean":
    case "null":
      return schema.type;
    case "number":
    case "integer":
      return "number";
    case "array": {
      const item = type(schema.items);
      return item.includes("|") ? `(${item})[]` : `${item}[]`;
    }
    case "object": {
      // Dates come as objects without properties: left open.
      if (!Object.keys(schema.properties ?? {}).length) {
        const extra = schema.additionalProperties;
        return typeof extra === "object" ? `Record<string, ${type(extra)}>` : "any";
      }
      const fields = Object.entries(schema.properties).map(
        ([name, value]) =>
          `${key(name)}${schema.required?.includes(name) ? "" : "?"}: ${type(value)}`,
      );
      return `{ ${fields.join("; ")} }`;
    }
    default:
      return "any";
  }
}

function result(operation: any): string {
  const content = (operation.responses["200"] ?? operation.responses["201"])?.content;
  if (!content) return "any";
  const json = content["application/json"];
  if (!json) return "Uint8Array";
  const properties = json.schema?.properties;
  if (!properties) return "any";
  return properties.response ? type(properties.response) : "void";
}

/** What the summary of the reference does not say. */
const notes: Record<string, string> = {
  "files.upload": " `content` is base64.",
  "files.write": " `content` is plain text.",
};

const resources = new Map<string, string[]>();
const used = new Set<string>();
const routes = new Set<string>();

for (const [path, operations] of Object.entries<any>(spec.paths)) {
  for (const [verb, operation] of Object.entries<any>(operations)) {
    const method = verb.toUpperCase();
    const route = `${method} ${path}`;
    routes.add(route);
    const name = names[route];
    if (!name) throw new Error(`No name for ${route} in scripts/names.ts`);
    if (used.has(name)) throw new Error(`Repeated name ${name} (${route})`);
    used.add(name);
    const [resource, call] = name.split(".") as [string, string];

    const args: string[] = [];
    const url = path.replace(/\{(\w+)\}/g, (_, param) => {
      args.push(`${param}: string`);
      return `\${segment(${param})}`;
    });
    const query = (operation.parameters ?? []).filter((p: any) => p.in === "query");
    const body = operation.requestBody?.content["application/json"]?.schema;
    const options: string[] = [];
    if (body) {
      const optional = body.required?.length ? "" : "?";
      args.push(`body${optional}: ${type(body)}`);
      options.push("body");
    } else if (query.length) {
      const optional = query.some((p: any) => p.required) ? "" : "?";
      const fields = query.map(
        (p: any) => `${key(p.name)}${p.required ? "" : "?"}: ${type(p.schema)}`,
      );
      args.push(`query${optional}: { ${fields.join("; ")} }`);
      options.push("query");
    }
    const scope = operation["x-scope"] ? ` Permission: \`${operation["x-scope"]}\`.` : "";
    const target = url === path ? JSON.stringify(path) : `\`${url}\``;
    const extra = options.length ? `, { ${options.join(", ")} }` : "";
    const methods = resources.get(resource) ?? [];
    resources.set(resource, methods);
    methods.push(
      `  /** ${operation.summary.replaceAll("*/", "*\\/")}.${scope}${notes[name] ?? ""} */\n` +
        `  ${call}(${args.join(", ")}): Promise<${result(operation)}> {\n` +
        `    return this.rest.request("${method}", ${target}${extra});\n  }`,
    );
  }
}

const gone = Object.keys(names).filter((route) => !routes.has(route));
if (gone.length) throw new Error(`Names of routes that are gone: ${gone.join(", ")}`);

const classes = [...resources].map(
  ([resource, methods]) =>
    `export class ${pascal(resource)} {\n  constructor(protected readonly rest: Rest) {}\n\n` +
    `${methods.join("\n\n")}\n}`,
);
const fields = [...resources.keys()];
const all =
  `export class Resources {\n${fields.map((r) => `  readonly ${r}: ${pascal(r)};`).join("\n")}\n\n` +
  `  constructor(rest: Rest) {\n${fields.map((r) => `    this.${r} = new ${pascal(r)}(rest);`).join("\n")}\n  }\n}`;

await Bun.write(
  new URL("../src/generated.ts", import.meta.url),
  `// Written by scripts/generate.ts: do not edit.\nimport { type Rest, segment } from "./rest.js";\n\n${[...classes, all].join("\n\n")}\n`,
);
console.log(`${used.size} operations, ${resources.size} resources`);

import { readFile, mkdir, writeFile, copyFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fetchDashboard } from "./index.js";
import { assetUrl } from "./server.js";
import { project, selection, type Dashboard, type Options } from "./model.js";

export async function buildStatic(
  out: string,
  fixture: string | undefined,
  options: Options,
) {
  let data: Dashboard;
  if (fixture) {
    const source: Dashboard = JSON.parse(await readFile(fixture, "utf8"));
    data = project(
      source,
      selection({
        symbols: options.symbols ?? source.symbols.map((s) => s.symbol),
        exchanges:
          options.exchanges ?? source.symbols[0]?.venues.map((r) => r.exchange),
      }),
    );
  } else data = await fetchDashboard(options);
  await mkdir(out, { recursive: true });
  const script = await readFile(assetUrl("embed.js"), "utf8");
  const require = createRequire(import.meta.url);
  // Static embeds use the same subset and share calculation as the HTTP API.
  await Promise.all([
    writeFile(join(out, "dashboard.json"), JSON.stringify(data)),
    writeFile(
      join(out, "embed.js"),
      'document.currentScript.dataset.fixture ??= "dashboard.json";\n' + script,
    ),
    copyFile(new URL("./model.js", import.meta.url), join(out, "model.js")),
    copyFile(
      require.resolve("decimal.js/decimal.mjs"),
      join(out, "decimal.js"),
    ),
    ...["embed.html", "widget.css"].map((name) =>
      copyFile(assetUrl(name), join(out, name)),
    ),
  ]);
}

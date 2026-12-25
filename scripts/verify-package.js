import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  access,
  mkdir,
  mkdtemp,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const dir = await mkdtemp(join(tmpdir(), "perp-package-"));
const consumer = join(dir, "consumer");
const env = { ...process.env, npm_config_cache: join(dir, "cache") };
function npm(args, cwd) {
  execFileSync(process.execPath, [process.env.npm_execpath, ...args], {
    cwd,
    env,
    stdio: "inherit",
  });
}
try {
  npm(["pack", "--pack-destination", dir], root);
  const archives = (await readdir(dir)).filter((f) => f.endsWith(".tgz"));
  assert.equal(archives.length, 1);
  await mkdir(consumer);
  await writeFile(
    join(consumer, "package.json"),
    '{"private":true,"type":"module"}',
  );
  npm(
    [
      "install",
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
      join(dir, archives[0]),
    ],
    consumer,
  );
  const installed = join(consumer, "node_modules/perp-basis-oi-widget");
  for (const name of ["embed.html", "embed.js", "widget.css"])
    await access(join(installed, "browser", name));
  const help = execFileSync(
    join(consumer, "node_modules/.bin/perp-basis-oi-widget"),
    ["--help"],
    { cwd: consumer, encoding: "utf8" },
  );
  assert.match(help, /build-static/);
  execFileSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      'import assert from "node:assert/strict"; import {fetchDashboard,exchanges} from "perp-basis-oi-widget"; assert.equal(typeof fetchDashboard,"function"); assert.equal(exchanges.length,10);',
    ],
    { cwd: consumer, stdio: "inherit" },
  );
  console.log(
    "Packed installation verified CLI, ESM exports and browser assets.",
  );
} finally {
  await rm(dir, { recursive: true, force: true });
}

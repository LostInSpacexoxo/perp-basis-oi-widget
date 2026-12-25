import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createDashboardServer } from "../dist/server.js";
import { fetchDashboard } from "../dist/index.js";
import { main } from "../dist/cli.js";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const readers = {
  bybit: async () => ({
    instrument: "BTCUSDT",
    openInterestBase: "1",
    markPrice: "9",
    indexPrice: "10",
    spotPrice: "10",
    lastPrice: "11",
  }),
  binance: async () => {
    throw Error("Rate limited");
  },
};
const options = { symbols: ["BTC", "ETH"], exchanges: ["bybit", "binance"] };
test("loopback routes serve assets and share a bounded cache across selections", async (t) => {
  let calls = 0;
  let finish;
  const gate = new Promise((resolve) => {
    finish = resolve;
  });
  const server = createDashboardServer(options, async (config) => {
    calls++;
    await gate;
    return fetchDashboard(config, readers);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const url = "http://127.0.0.1:" + server.address().port;
  const get = (path) => fetch(url + path);
  for (const [path, type, pattern] of [
    ["/embed.js", "javascript", /currentScript/],
    ["/embed.html", "html", /embed\.js/],
    ["/widget.css", "css", /\.panel/],
    ["/healthz", "json", /"ok"/],
  ]) {
    const res = await get(path);
    assert.equal(res.status, 200);
    assert.ok(res.headers.get("content-type").includes(type));
    assert.match(await res.text(), pattern);
  }
  assert.equal((await get("/api/dashboard?symbols=DOGE")).status, 400);
  assert.equal((await get("/api/dashboard?exchanges=htx")).status, 400);
  assert.equal((await get("/missing")).status, 404);
  assert.equal(
    (await fetch(url + "/api/dashboard", { method: "POST" })).status,
    405,
  );
  assert.equal(calls, 0);
  const responses = Promise.all([
    get("/api/dashboard"),
    get("/api/dashboard?symbols=ETH&exchanges=bybit"),
  ]);
  finish();
  const [all, part] = await responses;
  assert.equal(all.headers.get("access-control-allow-origin"), "*");
  const a = await all.json(),
    b = await part.json();
  assert.equal(a.errors.length, 2);
  assert.equal(b.symbols.length, 1);
  assert.equal(b.symbols[0].symbol, "ETH");
  assert.equal(b.errors.length, 0);
  assert.equal(b.symbols[0].venues[0].oiSharePct, "100");
  assert.equal(a.timestamp, b.timestamp);
  assert.equal(calls, 1);
});
test("failed refresh retries, then refresh interval expires", async (t) => {
  let calls = 0;
  const server = createDashboardServer(
    { ...options, refreshMs: 1 },
    async (config) => {
      if (++calls === 1) throw Error();
      return fetchDashboard(config, readers);
    },
  );
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((r) => server.close(r)));
  const url = "http://127.0.0.1:" + server.address().port + "/api/dashboard";
  assert.equal((await fetch(url)).status, 503);
  assert.equal((await fetch(url)).status, 200);
  await new Promise((r) => setTimeout(r, 5));
  assert.equal((await fetch(url)).status, 200);
  assert.equal(calls, 3);
});
test("snapshot CLI uses the requested selection and supports JSON and table output", async (t) => {
  const log = t.mock.method(console, "log", () => {}),
    table = t.mock.method(console, "table", () => {});
  const load = (config) => fetchDashboard(config, readers);
  await main(
    ["snapshot", "--symbols", "ETH", "--exchanges", "bybit", "--json"],
    load,
  );
  assert.equal(
    JSON.parse(log.mock.calls[0].arguments[0]).symbols[0].symbol,
    "ETH",
  );
  await main(["snapshot", "--symbols", "BTC", "--exchanges", "binance"], load);
  assert.equal(table.mock.calls[0].arguments[0][0]["OI USD"], "Unavailable");
  await assert.rejects(main(["serve", "--port", "-1"]), /Invalid|ambiguous/i);
});
test("static fixture export includes standalone ESM subset math and filtered snapshot", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "perp-static-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  // Match a browser's module semantics on all supported Node versions.
  await writeFile(join(dir, "package.json"), '{"type":"module"}');
  const fixture = join(dir, "input.json");
  await writeFile(
    fixture,
    JSON.stringify(await fetchDashboard(options, readers)),
  );
  await main([
    "build-static",
    "--out",
    dir,
    "--fixture",
    fixture,
    "--symbols",
    "ETH",
  ]);
  const data = JSON.parse(await readFile(join(dir, "dashboard.json"), "utf8"));
  assert.equal(data.symbols.length, 1);
  assert.equal(data.symbols[0].symbol, "ETH");
  assert.match(
    await readFile(join(dir, "embed.js"), "utf8"),
    /fixture \?\?= "dashboard.json"/,
  );
  const { project } = await import(pathToFileURL(join(dir, "model.js")).href);
  assert.equal(
    project(data, { symbols: ["ETH"], exchanges: ["bybit"] }).symbols[0]
      .venues[0].oiSharePct,
    "100",
  );
});

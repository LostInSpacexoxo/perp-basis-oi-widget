import test from "node:test";
import assert from "node:assert/strict";
import { parseHTML } from "linkedom";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import { fetchDashboard } from "../dist/index.js";

const source = await readFile(
  new URL("../browser/embed.js", import.meta.url),
  "utf8",
);
const fixture = await fetchDashboard(
  { symbols: ["BTC", "ETH"], exchanges: ["bybit", "okx", "htx"] },
  {
    bybit: async (symbol) => ({
      instrument: symbol,
      openInterestUsd: "1",
      markPrice: "101",
      indexPrice: "100",
      spotPrice: "100",
      lastPrice: "99",
    }),
    okx: async (symbol) => ({
      instrument: symbol,
      openInterestUsd: "9",
      markPrice: "99",
      indexPrice: "100",
      spotPrice: null,
      lastPrice: "102",
    }),
    htx: async () => {
      throw Error("Rate limited");
    },
  },
);
async function mount(attrs = {}, search = "") {
  const { document } = parseHTML(
    '<html><body><main></main><script src="https://widget.example/sub/embed.js"></script></body></html>',
  );
  const script = document.querySelector("script");
  document.currentScript = script;
  Object.assign(script.dataset, attrs);
  const requests = [],
    timers = [];
  const fetch = async (url, options) => {
    requests.push([url, options]);
    return { ok: true, json: async () => fixture };
  };
  runInNewContext(source, {
    document,
    URL,
    URLSearchParams,
    fetch,
    location: { search },
    setTimeout: (fn, delay) => timers.push({ fn, delay }),
  });
  await new Promise((r) => setImmediate(r));
  const host = document.querySelector("div");
  return { root: host.shadowRoot, host, requests, timers };
}
test("script-tag mount renders metrics, sorts rows, changes asset and view", async () => {
  const { root, host, requests, timers } = await mount({
    target: "main",
    symbols: "BTC,ETH",
    exchanges: "bybit,okx,htx",
    theme: "light",
    refreshMs: "4200",
  });
  assert.equal(host.parentElement.tagName, "MAIN");
  assert.ok(root.querySelector(".light"));
  assert.equal(
    requests[0][0],
    "https://widget.example/sub/api/dashboard?symbols=BTC%2CETH&exchanges=bybit%2Cokx%2Chtx",
  );
  assert.equal(requests[0][1].credentials, "omit");
  assert.equal(timers[0].delay, 4200);
  assert.equal(root.querySelector("tbody th").textContent, "OKX");
  assert.match(root.querySelector(".stats").textContent, /\$10/);
  assert.equal(root.querySelector(".badge").title, "Rate limited");
  assert.equal(root.querySelectorAll(".bar").length, 2);
  root.querySelector('[data-control="sort-openInterestUsd"]').click();
  assert.equal(root.querySelector("tbody th").textContent, "Bybit");
  root.querySelector('[data-control="asset-ETH"]').click();
  assert.match(root.querySelector("table").getAttribute("aria-label"), /ETH/);
  root.querySelector('[data-control="basis"]').click();
  assert.match(root.querySelector("thead").textContent, /Spot \(\$\)/);
  assert.ok(root.querySelector(".negative"));
  assert.ok(root.querySelector('td[aria-label="Unavailable"]'));
});
test("iframe options and automatic mounting work without a target", async () => {
  const { root, host } = await mount(
    { page: "" },
    "?view=deviation&theme=dark&symbols=ETH",
  );
  assert.equal(host.parentElement.tagName, "BODY");
  assert.ok(root.querySelector(".dark"));
  assert.match(root.querySelector("thead").textContent, /Index \(\$\)/);
});

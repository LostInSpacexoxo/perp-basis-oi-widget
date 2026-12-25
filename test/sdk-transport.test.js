import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { RestClient } from "gateio-api";
import { gateio } from "../dist/adapters/linear.js";
import { network } from "../dist/adapters/common.js";
import { normalize } from "../dist/model.js";

test("pinned Gate SDK requests public endpoints and preserves raw decimal literals", async (t) => {
  const calls = [];
  const server = createServer((req, res) => {
    calls.push(req.url);
    assert.equal(req.method, "GET");
    assert.equal(req.headers.authorization, undefined);
    assert.equal(req.headers.key, undefined);
    const routes = {
      "/futures/usdt/contracts/BTC_USDT": '{"quanto_multiplier":0.001}',
      "/futures/usdt/tickers?contract=BTC_USDT":
        '[{"contract":"BTC_USDT","total_size":9007199254740993,"mark_price":100.000000000000000001,"index_price":100,"last":"99","volume_24h_usd":"17"}]',
      "/spot/tickers?currency_pair=BTC_USDT": '[{"last":"100"}]',
    };
    res
      .writeHead(routes[req.url] ? 200 : 404, {
        "Content-Type": "application/json",
      })
      .end(routes[req.url] || "{}");
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((r) => server.close(r)));
  const client = new RestClient(
    { baseUrl: "http://127.0.0.1:" + server.address().port },
    network,
  );
  const row = normalize(await gateio(client)("BTC"));
  assert.equal(calls.length, 3);
  assert.equal(row.openInterestBase, "9007199254740.993");
  assert.equal(row.markIndexDeviationBps, "0.0000000000000001");
  assert.equal(row.spotPerpBasisBps, "-100");
});

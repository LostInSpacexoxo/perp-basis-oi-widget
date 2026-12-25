import test from "node:test";
import assert from "node:assert/strict";
import { fetchDashboard } from "../dist/index.js";
import { network } from "../dist/adapters/common.js";
import { project } from "../dist/model.js";

const quote = {
  instrument: "BTCUSDT",
  openInterestContracts: "300000000000000000.1",
  contractSize: "0.001",
  markPrice: "100.01",
  indexPrice: "100",
  lastPrice: "99.98",
  spotPrice: "100",
  volume24hUsd: "1.50",
};
test("price literals survive transport and large contract notionals stay exact", async () => {
  const decoded = network.transformResponse[0](
    '{"price":0.100000000000000000012,"id":2,"contracts":9007199254740993}',
  );
  assert.deepEqual(decoded, {
    price: "0.100000000000000000012",
    id: 2,
    contracts: "9007199254740993",
  });
  const data = await fetchDashboard(
    { symbols: ["btc"], exchanges: ["kucoin"] },
    { kucoin: async () => quote },
  );
  const row = data.symbols[0].venues[0];
  assert.equal(row.openInterestUsd, "30003000000000000.010001");
  assert.equal(row.oiSharePct, "100");
  assert.equal(row.markIndexDeviationBps, "1");
  assert.equal(row.spotPerpBasisBps, "-2");
});
test("weights exclude unavailable metrics and recompute for exchange subsets", async () => {
  const readers = {
    kucoin: async () => ({
      ...quote,
      openInterestUsd: "1",
      lastPrice: "101",
      volume24hUsd: "0.1",
    }),
    binance: async () => ({
      ...quote,
      openInterestUsd: "3",
      lastPrice: "99",
      markPrice: "99",
    }),
    okx: async () => ({
      ...quote,
      openInterestUsd: "6",
      indexPrice: null,
      spotPrice: null,
    }),
    htx: async () => {
      throw new Error("rate limited");
    },
  };
  const data = await fetchDashboard(
    { symbols: ["BTC", "ETH"], exchanges: Object.keys(readers) },
    readers,
  );
  assert.equal(data.errors.length, 2);
  const { venues, aggregate } = data.symbols[0];
  assert.equal(venues[0].oiSharePct, "10");
  assert.equal(venues[0].volumeToOiRatio, "0.1");
  assert.equal(venues[2].spotPerpBasisBps, null);
  assert.equal(venues[3].status, "unavailable");
  assert.deepEqual(aggregate, {
    totalOpenInterestUsd: "10",
    respondingVenues: 3,
    weightedMarkIndexDeviationBps: "-74.75",
    weightedSpotPerpBasisBps: "-50",
    basisDispersionBps: "200",
  });
  const subset = project(data, { symbols: ["ETH"], exchanges: ["binance"] });
  assert.equal(subset.symbols[0].venues[0].oiSharePct, "100");
  assert.equal(subset.symbols[0].aggregate.basisDispersionBps, null);
  assert.equal(subset.errors.length, 0);
});
test("zero open interest, absent reference and malformed inputs", async () => {
  const {
    symbols: [{ aggregate, venues }],
  } = await fetchDashboard(
    { symbols: ["BTC"], exchanges: ["okx", "htx"] },
    {
      okx: async () => ({ ...quote, openInterestUsd: "0", spotPrice: "0" }),
      htx: async () => ({ ...quote, markPrice: "NaN" }),
    },
  );
  assert.equal(aggregate.totalOpenInterestUsd, "0");
  assert.equal(aggregate.weightedSpotPerpBasisBps, null);
  for (const key of ["volumeToOiRatio", "oiSharePct", "spotPerpBasisBps"])
    assert.equal(venues[0][key], null);
  assert.equal(venues[1].status, "unavailable");
});

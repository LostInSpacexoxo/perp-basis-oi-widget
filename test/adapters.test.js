import test from "node:test";
import assert from "node:assert/strict";
import * as linear from "../dist/adapters/linear.js";
import * as contexts from "../dist/adapters/contexts.js";
import { coinbase } from "../dist/adapters/coinbase.js";
import { normalize } from "../dist/model.js";

const symbol = "BTCUSDT",
  spot = "100",
  mark = "100.25",
  index = "100",
  last = "99.5",
  volume = "199",
  oi = "2";
const returns = (value) => async () => value;
const data = (value) => returns({ data: value });
const product = {
  product_id: "BIP-20DEC30-CDE",
  product_type: "FUTURE",
  product_venue: "FCM",
  price: last,
  display_name: "BTC PERP",
  approximate_quote_24h_volume: volume,
  future_product_details: {
    venue: "cde",
    contract_root_unit: "BTC",
    contract_expiry_type: "EXPIRING",
    funding_interval: "3600s",
    contract_size: "0.01",
    open_interest: "200",
    mark_price: mark,
    index_price: index,
  },
};
const dated = {
  ...product,
  product_id: "BIT-24APR26-CDE",
  display_name: "BTC APR 26",
  future_product_details: {
    ...product.future_product_details,
    funding_interval: "",
  },
};
const clients = {
  gateio: linear.gateio({
    getFuturesContract: returns({ quanto_multiplier: "0.01" }),
    getFuturesTickers: returns([
      {
        contract: "BTC_USDT",
        total_size: "200",
        mark_price: mark,
        index_price: index,
        last,
        volume_24h_quote: volume,
      },
    ]),
    getSpotTicker: returns([{ last: spot }]),
  }),
  kucoin: linear.kucoin(
    {
      getSymbol: async (p) => {
        assert.equal(p.symbol, "XBTUSDTM");
        return {
          data: {
            symbol: p.symbol,
            status: "Open",
            isInverse: false,
            expireDate: null,
            openInterest: "20",
            multiplier: "0.1",
            markPrice: mark,
            indexPrice: index,
            lastTradePrice: last,
            turnoverOf24h: volume,
          },
        };
      },
    },
    { getTicker: data({ price: spot }) },
  ),
  coinbase: coinbase(
    {
      getPublicProducts: returns({
        products: [dated, product],
        num_products: 2,
      }),
      getPublicProduct: async (p) => {
        if (p.product_id === "BTC-USD") return { price: spot };
        assert.equal(p.product_id, product.product_id);
        return product;
      },
    },
    {},
  ),
  hyperliquid: contexts.hyperliquid({
    getPerpAssetContexts: returns([
      { universe: [{ name: "ETH" }, { name: "BTC" }] },
      [
        {},
        { dayNtlVlm: volume, openInterest: oi, oraclePx: index, markPx: mark },
      ],
    ]),
    getRecentTrades: returns([
      { time: 2, px: last },
      { time: 1, px: "5" },
    ]),
    getSpotAssetContexts: returns([
      {
        tokens: [
          { index: 1, name: "USDC" },
          { index: 2, name: "UBTC" },
        ],
        universe: [{ name: "@12", tokens: [2, 1] }],
      },
      [{ coin: "@12", midPx: spot }],
    ]),
  }),
  kraken: contexts.kraken(
    {
      getInstruments: returns({
        instruments: [
          { symbol: "PF_XBTUSD", tradeable: true, contractSize: "1" },
        ],
      }),
      getTickers: returns({
        tickers: [
          {
            symbol: "PF_XBTUSD",
            tag: "perpetual",
            openInterest: oi,
            markPrice: mark,
            indexPrice: index,
            last,
            volumeQuote: volume,
          },
        ],
      }),
    },
    { getTicker: returns({ result: { XXBTZUSD: { c: [spot] } } }) },
  ),
  htx: contexts.htx(
    {
      getLinearSwapOpenInterest: data([
        { contract_code: "BTC-USDT", amount: oi, volume: "200" },
      ]),
      getLinearSwapTicker: returns({
        tick: { close: last, trade_turnover: volume },
      }),
      getLinearSwapIndexPrice: data([{ index_price: index }]),
      getLinearSwapMarkKlines: data([{ close: mark }]),
    },
    { getTicker: returns({ tick: { close: spot } }) },
  ),
  binance: linear.binance(
    {
      getOpenInterest: returns({ openInterest: oi }),
      getMarkPrice: returns({ markPrice: mark, indexPrice: index }),
      get24hrChangeStatistics: returns({
        lastPrice: last,
        quoteVolume: volume,
      }),
    },
    { getSymbolPriceTicker: returns({ price: spot }) },
  ),
  bybit: linear.bybit({
    getTickers: async (p) => ({
      retCode: 0,
      result: {
        list: [
          p.category === "spot"
            ? { lastPrice: spot }
            : {
                symbol,
                openInterest: oi,
                openInterestValue: "200.5",
                lastPrice: last,
                markPrice: mark,
                indexPrice: index,
                turnover24h: volume,
              },
        ],
      },
    }),
  }),
  okx: linear.okx({
    getCandles: returns(
      Array.from({ length: 289 }, (_, i) => [
        String(300000 * i),
        "",
        "",
        "",
        "",
        "",
        "",
        i === 0 ? "199" : "0",
        i === 288 ? "0" : "1",
      ]),
    ),
    getOpenInterest: returns([{ oi: "200", oiCcy: oi, oiUsd: "200.5" }]),
    getMarkPrice: returns([{ markPx: mark }]),
    getIndexTickers: returns([{ idxPx: index }]),
    getTicker: async (p) =>
      p.instId.endsWith("SWAP") ? [{ last, volCcy24h: oi }] : [{ last: spot }],
  }),
  bitget: linear.bitget({
    getFuturesTicker: data([
      {
        symbol,
        holdingAmount: oi,
        lastPr: last,
        indexPrice: index,
        markPrice: mark,
        usdtVolume: volume,
      },
    ]),
    getSpotTicker: data([{ lastPr: spot }]),
  }),
};
for (const [venue, read] of Object.entries(clients))
  test(venue + " normalizes public SDK units", async () => {
    const row = normalize(await read("BTC"));
    assert.equal(row.openInterestBase, "2");
    assert.equal(row.openInterestUsd, "200.5");
    assert.equal(row.volume24hUsd, "199");
    assert.equal(row.markIndexDeviationBps, "25");
    assert.equal(row.spotPerpBasisBps, "-50");
  });
test("Coinbase INTX discovery uses metadata and retains missing prices", async () => {
  const intx = {
    ...product,
    product_id: "BTC-PERP-INTX",
    product_venue: "INTX",
    future_product_details: {
      venue: "",
      contract_expiry_type: "PERPETUAL",
      contract_root_unit: "BTC",
      contract_size: "1",
      perpetual_details: { open_interest: "2" },
    },
  };
  const read = coinbase(
    {
      getPublicProducts: returns({ products: [dated, intx], num_products: 2 }),
      getPublicProduct: async (p) => {
        if (p.product_id === "BTC-USD") throw Error("no spot");
        return intx;
      },
    },
    {},
  );
  const row = normalize(await read("BTC"));
  assert.equal(row.instrument, intx.product_id);
  assert.equal(row.openInterestUsd, "199");
  assert.equal(row.markIndexDeviationBps, null);
  assert.equal(row.spotPerpBasisBps, null);
});
test("Coinbase falls back to active linear global perpetual when list contains only dated futures", async () => {
  const market = {
    instrument_name: "BTC_USDC-PERPETUAL",
    base_currency: "BTC",
    quote_currency: "USDC",
    kind: "future",
    is_active: true,
    settlement_period: "perpetual",
    instrument_type: "linear",
  };
  const read = coinbase(
    {
      getPublicProducts: returns({ products: [dated], num_products: 1 }),
      getPublicProduct: returns({ price: spot }),
    },
    {
      getInstruments: returns([
        { ...market, settlement_period: "month" },
        market,
      ]),
      getTicker: async (p) => {
        assert.equal(p.instrument_name, market.instrument_name);
        return {
          open_interest: oi,
          mark_price: mark,
          index_price: index,
          last_price: last,
          stats: { volume_usd: volume },
        };
      },
    },
  );
  assert.equal(normalize(await read("BTC")).openInterestUsd, "200.5");
});
test("Coinbase uses a complete perpetual quote without combining prices across contracts", async () => {
  const listing = {
    ...product,
    future_product_details: {
      ...product.future_product_details,
      mark_price: undefined,
    },
  };
  const globalMarket = {
    instrument_name: "BTC_USDC-PERPETUAL",
    base_currency: "BTC",
    quote_currency: "USDC",
    kind: "future",
    is_active: true,
    settlement_period: "perpetual",
    instrument_type: "linear",
  };
  const read = coinbase(
    {
      getPublicProducts: returns({ products: [listing], num_products: 1 }),
      getPublicProduct: async ({ product_id }) =>
        product_id === "BTC-USD" ? { price: spot } : listing,
    },
    {
      getInstruments: returns([globalMarket]),
      getTicker: returns({
        open_interest: "5",
        mark_price: "90",
        index_price: "100",
        last_price: "89",
        stats: { volume_usd: "300" },
      }),
    },
  );
  const row = normalize(await read("BTC"));
  assert.equal(row.instrument, globalMarket.instrument_name);
  assert.equal(row.openInterestUsd, "450");
  assert.equal(row.markIndexDeviationBps, "-1000");
});

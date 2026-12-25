import { Decimal } from "./decimal.js";
export const D = Decimal.clone({ precision: 64 });

export const exchanges = [
  "gateio",
  "kucoin",
  "coinbase",
  "hyperliquid",
  "kraken",
  "htx",
  "binance",
  "bybit",
  "okx",
  "bitget",
] as const;
export type Exchange = (typeof exchanges)[number];
export type Value = string | number | null | undefined;
export interface Quote {
  instrument: string;
  openInterestBase?: Value;
  openInterestContracts?: Value;
  contractSize?: Value;
  openInterestUsd?: Value;
  markPrice?: Value;
  indexPrice?: Value;
  lastPrice?: Value;
  spotPrice?: Value;
  volume24hUsd?: Value;
}
export type Reader = (symbol: string) => Promise<Quote>;
export type Readers = Partial<Record<Exchange, Reader>>;
export interface Selection {
  symbols: string[];
  exchanges: Exchange[];
}
export type Options = {
  symbols?: readonly string[];
  exchanges?: readonly string[];
};
export function selection(options: Options = {}): Selection {
  const symbols = [
    ...new Set(
      (options.symbols ?? ["BTC", "ETH", "SOL"]).map((s) =>
        s.trim().toUpperCase(),
      ),
    ),
  ];
  const venues = [
    ...new Set(
      (options.exchanges ?? exchanges).map((s) => s.trim().toLowerCase()),
    ),
  ];
  if (
    !symbols.length ||
    symbols.length > 32 ||
    symbols.some((s) => !/^[A-Z0-9]{1,20}$/.test(s))
  )
    throw new Error("Expected 1–32 alphanumeric asset symbols");
  if (!venues.length || venues.some((v) => !exchanges.includes(v as Exchange)))
    throw new Error("Unknown or empty exchange selection");
  return { symbols, exchanges: venues as Exchange[] };
}
function decimal(value: Value, positive = false) {
  if (value == null || value === "") return null;
  const n = new D(value);
  if (!n.isFinite() || n.isNegative())
    throw new Error("Invalid market measurement");
  return positive && n.isZero() ? null : n;
}
export function normalize(q: Quote) {
  const contracts = decimal(q.openInterestContracts),
    size = decimal(q.contractSize, true);
  const base =
    decimal(q.openInterestBase) ?? (contracts && size && contracts.times(size));
  const mark = decimal(q.markPrice, true),
    index = decimal(q.indexPrice, true),
    last = decimal(q.lastPrice, true),
    spot = decimal(q.spotPrice, true);
  const valuation = mark ?? last;
  const usd =
    decimal(q.openInterestUsd) ?? (base && valuation && base.times(valuation));
  if (!usd) throw new Error("Open interest or valuation price unavailable");
  const volume = decimal(q.volume24hUsd);
  const bps = (price: Decimal | null, ref: Decimal | null) =>
    price && ref ? price.minus(ref).times(10000).div(ref).toFixed() : null;
  return {
    instrument: q.instrument,
    openInterestBase: base?.toFixed() ?? null,
    openInterestContracts: contracts?.toFixed() ?? null,
    contractSize: size?.toFixed() ?? null,
    openInterestUsd: usd.toFixed(),
    markPrice: mark?.toFixed() ?? null,
    indexPrice: index?.toFixed() ?? null,
    lastPrice: last?.toFixed() ?? null,
    spotPrice: spot?.toFixed() ?? null,
    volume24hUsd: volume?.toFixed() ?? null,
    markIndexDeviationBps: bps(mark, index),
    spotPerpBasisBps: bps(last, spot),
    volumeToOiRatio: volume && !usd.isZero() ? volume.div(usd).toFixed() : null,
  };
}
export type Row =
  | ({
      exchange: Exchange;
      status: "available";
      oiSharePct: string | null;
    } & ReturnType<typeof normalize>)
  | { exchange: Exchange; status: "unavailable"; error: string };
export function summarize(symbol: string, rows: Row[]) {
  const available = rows.filter((r) => r.status === "available");
  const total = available.reduce(
    (sum, r) => sum.plus(r.openInterestUsd),
    new D(0),
  );
  const weighted = (key: "spotPerpBasisBps" | "markIndexDeviationBps") => {
    let weights = new D(0),
      sum = new D(0);
    for (const row of available) {
      const value = row[key];
      if (value === null) continue;
      weights = weights.plus(row.openInterestUsd);
      sum = sum.plus(new D(value).times(row.openInterestUsd));
    }
    return weights.isZero() ? null : sum.div(weights).toFixed();
  };
  const basis = available.flatMap((r) =>
    r.spotPerpBasisBps === null ? [] : [r.spotPerpBasisBps],
  );
  return {
    symbol,
    aggregate: {
      totalOpenInterestUsd: total.toFixed(),
      respondingVenues: available.length,
      weightedMarkIndexDeviationBps: weighted("markIndexDeviationBps"),
      weightedSpotPerpBasisBps: weighted("spotPerpBasisBps"),
      basisDispersionBps:
        basis.length >= 2
          ? D.max(...basis)
              .minus(D.min(...basis))
              .toFixed()
          : null,
    },
    venues: rows.map((r) =>
      r.status === "unavailable"
        ? r
        : {
            ...r,
            oiSharePct: total.isZero()
              ? null
              : new D(r.openInterestUsd).times(100).div(total).toFixed(),
          },
    ),
  };
}
export type Dashboard = {
  timestamp: string;
  symbols: ReturnType<typeof summarize>[];
  errors: { symbol: string; exchange: Exchange; message: string }[];
};
export function project(data: Dashboard, config: Selection): Dashboard {
  return {
    timestamp: data.timestamp,
    symbols: config.symbols.map((symbol) => {
      const found = data.symbols.find((s) => s.symbol === symbol);
      if (!found) throw new Error("Symbol outside dashboard selection");
      return summarize(
        symbol,
        config.exchanges.map((exchange) => {
          const row = found.venues.find((r) => r.exchange === exchange);
          if (!row) throw new Error("Exchange outside dashboard selection");
          return row;
        }),
      );
    }),
    errors: data.errors.filter(
      (e) =>
        config.symbols.includes(e.symbol) &&
        config.exchanges.includes(e.exchange),
    ),
  };
}

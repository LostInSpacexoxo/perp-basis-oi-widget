import { Decimal } from "./decimal.js";
export declare const D: typeof Decimal;
export declare const exchanges: readonly ["gateio", "kucoin", "coinbase", "hyperliquid", "kraken", "htx", "binance", "bybit", "okx", "bitget"];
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
export declare function selection(options?: Options): Selection;
export declare function normalize(q: Quote): {
    instrument: string;
    openInterestBase: string | null;
    openInterestContracts: string | null;
    contractSize: string | null;
    openInterestUsd: string;
    markPrice: string | null;
    indexPrice: string | null;
    lastPrice: string | null;
    spotPrice: string | null;
    volume24hUsd: string | null;
    markIndexDeviationBps: string | null;
    spotPerpBasisBps: string | null;
    volumeToOiRatio: string | null;
};
export type Row = ({
    exchange: Exchange;
    status: "available";
    oiSharePct: string | null;
} & ReturnType<typeof normalize>) | {
    exchange: Exchange;
    status: "unavailable";
    error: string;
};
export declare function summarize(symbol: string, rows: Row[]): {
    symbol: string;
    aggregate: {
        totalOpenInterestUsd: string;
        respondingVenues: number;
        weightedMarkIndexDeviationBps: string | null;
        weightedSpotPerpBasisBps: string | null;
        basisDispersionBps: string | null;
    };
    venues: ({
        exchange: Exchange;
        status: "unavailable";
        error: string;
    } | {
        oiSharePct: string | null;
        exchange: Exchange;
        status: "available";
        instrument: string;
        openInterestBase: string | null;
        openInterestContracts: string | null;
        contractSize: string | null;
        openInterestUsd: string;
        markPrice: string | null;
        indexPrice: string | null;
        lastPrice: string | null;
        spotPrice: string | null;
        volume24hUsd: string | null;
        markIndexDeviationBps: string | null;
        spotPerpBasisBps: string | null;
        volumeToOiRatio: string | null;
    })[];
};
export type Dashboard = {
    timestamp: string;
    symbols: ReturnType<typeof summarize>[];
    errors: {
        symbol: string;
        exchange: Exchange;
        message: string;
    }[];
};
export declare function project(data: Dashboard, config: Selection): Dashboard;

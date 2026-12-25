import { RestClient as Hyperliquid } from "@siebly/hyperliquid-api";
import { DerivativesClient, SpotClient as KrakenSpot, } from "@siebly/kraken-api";
import { FuturesClient, SpotClient as HtxSpot } from "@siebly/htx-api";
import { network, once, optional, requireMarket } from "./common.js";
export function hyperliquid(client = new Hyperliquid({}, network)) {
    const perpMarkets = once(() => client.getPerpAssetContexts());
    const spotMarkets = once(() => client.getSpotAssetContexts());
    return async (symbol) => {
        const [[meta, contexts], trades, spot] = await Promise.all([
            perpMarkets(),
            optional(() => client.getRecentTrades({ coin: symbol })),
            optional(async () => {
                const [spotMeta, ctxs] = await spotMarkets();
                const names = new Map(spotMeta.tokens.map((t) => [t.index, t.name]));
                const bases = [
                    symbol,
                    ...(["BTC", "ETH", "SOL"].includes(symbol) ? ["U" + symbol] : []),
                ];
                for (const base of bases) {
                    const pair = spotMeta.universe.find((p) => names.get(p.tokens[0]) === base &&
                        names.get(p.tokens[1]) === "USDC");
                    if (pair)
                        return ctxs.find((c) => c.coin === pair.name)?.midPx;
                }
            }),
        ]);
        const ctx = requireMarket(contexts[meta.universe.findIndex((m) => m.name === symbol && !m.isDelisted)]);
        const latest = trades?.reduce((a, b) => (!a || b.time > a.time ? b : a), undefined);
        return {
            instrument: symbol,
            openInterestBase: ctx.openInterest,
            markPrice: ctx.markPx,
            indexPrice: ctx.oraclePx,
            lastPrice: latest?.px,
            volume24hUsd: ctx.dayNtlVlm,
            spotPrice: spot,
        };
    };
}
export function kraken(client = new DerivativesClient({}, network), spot = new KrakenSpot({}, network)) {
    const instruments = once(() => client.getInstruments()), tickers = once(() => client.getTickers());
    return async (asset) => {
        const base = asset === "BTC" ? "XBT" : asset;
        const [specs, quotes, price] = await Promise.all([
            instruments(),
            tickers(),
            optional(async () => Object.values((await spot.getTicker({ pair: base + "USD" })).result)[0]?.c[0]),
        ]);
        const spec = requireMarket(specs.instruments.find((i) => [base, asset].some((b) => i.symbol.toUpperCase() === "PF_" + b + "USD") && i.tradeable));
        const t = requireMarket(quotes.tickers.find((t) => t.symbol.toUpperCase() === spec.symbol.toUpperCase() &&
            t.tag === "perpetual" &&
            !t.suspended));
        return {
            instrument: spec.symbol,
            openInterestContracts: t.openInterest,
            contractSize: spec.contractSize,
            markPrice: t.markPrice,
            indexPrice: t.indexPrice,
            lastPrice: t.last,
            volume24hUsd: t.volumeQuote,
            spotPrice: price,
        };
    };
}
export function htx(client = new FuturesClient({}, network), spot = new HtxSpot({}, network)) {
    return async (asset) => {
        const contract_code = asset + "-USDT", params = { contract_code };
        const [interests, ticker, index, mark, price] = await Promise.all([
            client.getLinearSwapOpenInterest(params),
            client.getLinearSwapTicker(params),
            client.getLinearSwapIndexPrice(params),
            client.getLinearSwapMarkKlines({ ...params, period: "1min", size: 1 }),
            optional(async () => (await spot.getTicker({ symbol: asset.toLowerCase() + "usdt" })).tick
                .close),
        ]);
        const oi = requireMarket(interests.data.find((o) => o.contract_code === contract_code));
        return {
            instrument: contract_code,
            openInterestBase: oi.amount,
            openInterestContracts: oi.volume,
            markPrice: mark.data[0]?.close,
            indexPrice: index.data[0]?.index_price,
            lastPrice: ticker.tick.close,
            spotPrice: price,
            volume24hUsd: ticker.tick.trade_turnover ?? oi.trade_turnover,
        };
    };
}

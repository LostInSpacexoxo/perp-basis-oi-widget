import { USDMClient, MainClient } from "binance";
import { RestClientV5 } from "bybit-api";
import { RestClient as Gate } from "gateio-api";
import { FuturesClient, SpotClient } from "kucoin-api";
import { RestClientV2 } from "bitget-api";
import { RestClient as Okx } from "okx-api";
import { network, optional, requireMarket } from "./common.js";
import { D } from "../model.js";
export function gateio(client = new Gate({}, network)) {
    return async (asset) => {
        const contract = asset + "_USDT", params = { settle: "usdt", contract };
        const [spec, tickers, spot] = await Promise.all([
            client.getFuturesContract(params),
            client.getFuturesTickers(params),
            optional(async () => (await client.getSpotTicker({ currency_pair: contract }))[0]?.last),
        ]);
        const t = requireMarket(tickers.find((t) => t.contract === contract));
        return {
            instrument: contract,
            openInterestContracts: t.total_size,
            contractSize: spec.quanto_multiplier,
            markPrice: t.mark_price,
            indexPrice: t.index_price,
            lastPrice: t.last,
            spotPrice: spot,
            volume24hUsd: t.volume_24h_usd || t.volume_24h_quote,
        };
    };
}
export function kucoin(client = new FuturesClient({}, network), spot = new SpotClient({}, network)) {
    return async (asset) => {
        const symbol = (asset === "BTC" ? "XBT" : asset) + "USDTM";
        const [{ data: t }, price] = await Promise.all([
            client.getSymbol({ symbol }),
            optional(async () => (await spot.getTicker({ symbol: asset + "-USDT" })).data.price),
        ]);
        if (t.symbol !== symbol ||
            t.expireDate != null ||
            t.isInverse ||
            t.status !== "Open")
            throw new Error("No active linear perpetual");
        return {
            instrument: symbol,
            openInterestContracts: t.openInterest,
            contractSize: t.multiplier,
            markPrice: t.markPrice,
            indexPrice: t.indexPrice,
            lastPrice: t.lastTradePrice,
            volume24hUsd: t.turnoverOf24h,
            spotPrice: price,
        };
    };
}
export function binance(client = new USDMClient({}, network), spot = new MainClient({}, network)) {
    return async (asset) => {
        const symbol = asset + "USDT", params = { symbol };
        const [oi, mark, ticker, price] = await Promise.all([
            client.getOpenInterest(params),
            client.getMarkPrice(params),
            client.get24hrChangeStatistics(params),
            optional(async () => {
                const t = await spot.getSymbolPriceTicker(params);
                return (Array.isArray(t) ? t.find((v) => v.symbol === symbol) : t)
                    ?.price;
            }),
        ]);
        return {
            instrument: symbol,
            openInterestBase: oi.openInterest,
            markPrice: mark.markPrice,
            indexPrice: mark.indexPrice,
            lastPrice: ticker.lastPrice,
            volume24hUsd: ticker.quoteVolume,
            spotPrice: price,
        };
    };
}
export function bybit(client = new RestClientV5({}, network)) {
    return async (asset) => {
        const symbol = asset + "USDT";
        const [reply, price] = await Promise.all([
            client.getTickers({ category: "linear", symbol }),
            optional(async () => (await client.getTickers({ category: "spot", symbol })).result.list[0]
                ?.lastPrice),
        ]);
        if (reply.retCode !== 0)
            throw new Error("Bybit ticker request failed");
        const t = requireMarket(reply.result.list.find((t) => t.symbol === symbol));
        return {
            instrument: symbol,
            openInterestBase: t.openInterest,
            openInterestUsd: t.openInterestValue,
            markPrice: t.markPrice,
            indexPrice: t.indexPrice,
            lastPrice: t.lastPrice,
            volume24hUsd: t.turnover24h,
            spotPrice: price,
        };
    };
}
export function bitget(client = new RestClientV2({}, network)) {
    return async (asset) => {
        const symbol = asset + "USDT";
        const [reply, price] = await Promise.all([
            client.getFuturesTicker({ symbol, productType: "USDT-FUTURES" }),
            optional(async () => (await client.getSpotTicker({ symbol })).data[0]?.lastPr),
        ]);
        const t = requireMarket(reply.data.find((t) => t.symbol === symbol));
        return {
            instrument: symbol,
            openInterestBase: t.holdingAmount,
            markPrice: t.markPrice,
            indexPrice: t.indexPrice,
            lastPrice: t.lastPr,
            volume24hUsd: t.usdtVolume || t.quoteVolume,
            spotPrice: price,
        };
    };
}
export function okx(client = new Okx({}, network)) {
    return async (asset) => {
        const pair = asset + "-USDT", instId = pair + "-SWAP", params = { instId, instType: "SWAP" };
        const [interests, marks, indexes, tickers, volume, spot] = await Promise.all([
            client.getOpenInterest(params),
            client.getMarkPrice(params),
            client.getIndexTickers({ instId: pair }),
            client.getTicker({ instId }),
            optional(async () => {
                // volCcy24h on a SWAP ticker is base volume. Sum quote turnover
                // over the most recent 24h ending at a completed five-minute bar.
                const candles = await client.getCandles({
                    instId,
                    bar: "5m",
                    limit: "289",
                });
                const bars = candles
                    .filter((c) => c[8] === "1")
                    .sort((a, b) => Number(b[0]) - Number(a[0]))
                    .slice(0, 288);
                if (bars.length !== 288 ||
                    bars.some((c, i) => i > 0 && Number(bars[i - 1][0]) - Number(c[0]) !== 300000))
                    return null;
                return bars.reduce((sum, c) => sum.plus(c[7]), new D(0)).toFixed();
            }),
            optional(async () => (await client.getTicker({ instId: pair }))[0]?.last),
        ]);
        const oi = requireMarket(interests[0]), t = requireMarket(tickers[0]);
        return {
            instrument: instId,
            openInterestBase: oi.oiCcy,
            openInterestContracts: oi.oi,
            openInterestUsd: oi.oiUsd,
            markPrice: marks[0]?.markPx,
            indexPrice: indexes[0]?.idxPx,
            lastPrice: t.last,
            volume24hUsd: volume,
            spotPrice: spot,
        };
    };
}

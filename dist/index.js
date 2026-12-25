import { gateio, kucoin, binance, bybit, okx, bitget, } from "./adapters/linear.js";
import { hyperliquid, kraken, htx } from "./adapters/contexts.js";
import { coinbase } from "./adapters/coinbase.js";
import { normalize, selection, summarize, } from "./model.js";
export { exchanges, selection } from "./model.js";
const factories = {
    gateio,
    kucoin,
    coinbase,
    hyperliquid,
    kraken,
    htx,
    binance,
    bybit,
    okx,
    bitget,
};
export async function fetchDashboard(options = {}, readers) {
    const config = selection(options);
    const columns = await Promise.all(config.exchanges.map(async (exchange) => {
        let read;
        // Readers and bulk discovery promises live for one snapshot.
        return Promise.all(config.symbols.map(async (symbol) => {
            try {
                read ??= readers ? readers[exchange] : factories[exchange]();
                if (!read)
                    throw new Error("Venue reader unavailable");
                return {
                    exchange,
                    status: "available",
                    oiSharePct: null,
                    ...normalize(await read(symbol)),
                };
            }
            catch (error) {
                const message = error instanceof Error ? error.message : "Venue request failed";
                return { exchange, status: "unavailable", error: message };
            }
        }));
    }));
    const symbols = config.symbols.map((symbol, i) => summarize(symbol, columns.map((column) => column[i])));
    return {
        timestamp: new Date().toISOString(),
        symbols,
        errors: symbols.flatMap((s) => s.venues.flatMap((r) => r.status === "unavailable"
            ? [{ symbol: s.symbol, exchange: r.exchange, message: r.error }]
            : [])),
    };
}

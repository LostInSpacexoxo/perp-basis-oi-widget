#!/usr/bin/env node
import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";
import { fetchDashboard } from "./index.js";
import { createDashboardServer } from "./server.js";
import { buildStatic } from "./static.js";
const help = `perp-basis-oi-widget 0.1.0

  serve [--host 127.0.0.1] [--port 8791] [--refresh-ms 15000]
  snapshot [--json]
  build-static --out <directory> [--fixture <dashboard.json>]

All commands accept --symbols BTC,ETH,SOL and --exchanges gateio,kucoin,coinbase,hyperliquid,kraken,htx,binance,bybit,okx,bitget.
`;
function integer(raw, max) {
    const n = Number(raw);
    if (!/^\d+$/.test(raw) || !Number.isSafeInteger(n) || n < 1 || n > max)
        throw Error("Invalid numeric option: " + raw);
    return n;
}
export async function main(argv, load = fetchDashboard) {
    if (!argv.length || argv.includes("--help") || argv.includes("-h")) {
        console.log(help);
        return;
    }
    const [command, ...args] = argv;
    if (!["snapshot", "serve", "build-static"].includes(command))
        throw Error("Unknown command. Use --help.");
    const text = { type: "string" };
    const common = { symbols: text, exchanges: text };
    const config = (values) => ({
        symbols: values.symbols?.split(","),
        exchanges: values.exchanges?.split(","),
    });
    if (command === "snapshot") {
        const { values } = parseArgs({
            args,
            options: { ...common, json: { type: "boolean" } },
        });
        const data = await load(config(values));
        if (values.json)
            console.log(JSON.stringify(data, null, 2));
        else
            console.table(data.symbols.flatMap((s) => s.venues.map((r) => ({
                symbol: s.symbol,
                exchange: r.exchange,
                "OI USD": r.status === "available" ? r.openInterestUsd : "Unavailable",
                "Share %": r.status === "available" ? r.oiSharePct : null,
                "Deviation bps": r.status === "available" ? r.markIndexDeviationBps : null,
                "Basis bps": r.status === "available" ? r.spotPerpBasisBps : null,
                "Vol/OI": r.status === "available" ? r.volumeToOiRatio : null,
            }))));
    }
    else if (command === "build-static") {
        const { values } = parseArgs({
            args,
            options: { ...common, out: text, fixture: text },
        });
        if (!values.out)
            throw Error("build-static requires --out <directory>");
        await buildStatic(values.out, values.fixture, config(values));
    }
    else {
        const { values } = parseArgs({
            args,
            options: { ...common, host: text, port: text, "refresh-ms": text },
        });
        const port = integer(values.port ?? "8791", 65535), host = values.host || "127.0.0.1";
        const server = createDashboardServer({
            ...config(values),
            refreshMs: integer(values["refresh-ms"] ?? "15000", 2147483647),
        }, load);
        await new Promise((resolve, reject) => {
            server.once("error", reject);
            server.listen(port, host, resolve);
        });
        console.log(`Listening on http://${host.includes(":") ? "[" + host + "]" : host}:${port}/embed.html`);
    }
}
if (process.argv[1]) {
    // Package managers link the executable into .bin.
    const { realpathSync } = await import("node:fs");
    if (import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
        main(process.argv.slice(2)).catch((error) => {
            console.error(error.message);
            process.exitCode = 1;
        });
    }
}

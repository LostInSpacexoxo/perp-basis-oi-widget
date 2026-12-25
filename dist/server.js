import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fetchDashboard } from "./index.js";
import { project, selection } from "./model.js";
export const assets = {
    "/embed.js": "text/javascript",
    "/embed.html": "text/html",
    "/widget.css": "text/css",
};
export function assetUrl(name) {
    return new URL("../browser/" + name, import.meta.url);
}
export function createDashboardServer(options = {}, load = fetchDashboard) {
    const configured = selection(options);
    const refreshMs = options.refreshMs ?? 15000;
    if (!Number.isSafeInteger(refreshMs) || refreshMs < 1)
        throw new Error("Invalid refresh interval");
    let expires = 0, cached;
    function snapshot() {
        if (!cached || Date.now() >= expires) {
            expires = Infinity;
            cached = load(configured).then((data) => {
                expires = Date.now() + refreshMs;
                return data;
            }, (error) => {
                cached = undefined;
                throw error;
            });
        }
        return cached;
    }
    return createServer(async (req, res) => {
        res.setHeader("Access-Control-Allow-Origin", "*");
        res.setHeader("X-Content-Type-Options", "nosniff");
        const send = (status, body) => {
            res
                .writeHead(status, {
                "Content-Type": "application/json; charset=utf-8",
                "Cache-Control": "no-store",
            })
                .end(JSON.stringify(body));
        };
        try {
            if (req.method !== "GET") {
                res.setHeader("Allow", "GET");
                return send(405, { error: "Use GET" });
            }
            const url = new URL(req.url ?? "/", "http://localhost");
            if (url.pathname === "/healthz")
                return send(200, { status: "ok" });
            if (url.pathname === "/api/dashboard") {
                let config;
                try {
                    config = selection({
                        symbols: url.searchParams.get("symbols")?.split(",") ?? configured.symbols,
                        exchanges: url.searchParams.get("exchanges")?.split(",") ??
                            configured.exchanges,
                    });
                    if (config.symbols.some((s) => !configured.symbols.includes(s)) ||
                        config.exchanges.some((e) => !configured.exchanges.includes(e)))
                        throw Error("Selection outside configured dashboard");
                }
                catch (e) {
                    return send(400, { error: e.message });
                }
                return send(200, project(await snapshot(), config));
            }
            if (Object.hasOwn(assets, url.pathname)) {
                const body = await readFile(assetUrl(url.pathname.slice(1)));
                return res
                    .writeHead(200, {
                    "Content-Type": assets[url.pathname] + "; charset=utf-8",
                })
                    .end(body);
            }
            return send(404, { error: "Route not found" });
        }
        catch {
            return send(503, { error: "Dashboard unavailable" });
        }
    });
}

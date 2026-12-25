import { fetchDashboard } from "./index.js";
import { type Options } from "./model.js";
export declare const assets: {
    readonly "/embed.js": "text/javascript";
    readonly "/embed.html": "text/html";
    readonly "/widget.css": "text/css";
};
export declare function assetUrl(name: string): URL;
export declare function createDashboardServer(options?: Options & {
    refreshMs?: number;
}, load?: typeof fetchDashboard): import("http").Server<typeof import("http").IncomingMessage, typeof import("http").ServerResponse>;

import { RestClient as Hyperliquid } from "@siebly/hyperliquid-api";
import { DerivativesClient, SpotClient as KrakenSpot } from "@siebly/kraken-api";
import { FuturesClient, SpotClient as HtxSpot } from "@siebly/htx-api";
import type { Reader } from "../model.js";
export declare function hyperliquid(client?: Hyperliquid): Reader;
export declare function kraken(client?: DerivativesClient, spot?: KrakenSpot): Reader;
export declare function htx(client?: FuturesClient, spot?: HtxSpot): Reader;

import { CBAdvancedTradeClient, CBAdvancedTradeGlobalClient } from "coinbase-api";
import type { Reader } from "../model.js";
export declare function coinbase(client?: CBAdvancedTradeClient, global?: CBAdvancedTradeGlobalClient): Reader;

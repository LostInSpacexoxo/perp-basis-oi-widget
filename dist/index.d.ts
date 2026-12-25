import { type Dashboard, type Options, type Readers } from "./model.js";
export { exchanges, selection } from "./model.js";
export type { Dashboard, Exchange, Options, Quote, Reader, Readers, Row, } from "./model.js";
export declare function fetchDashboard(options?: Options, readers?: Readers): Promise<Dashboard>;

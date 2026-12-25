import {
  CBAdvancedTradeClient,
  CBAdvancedTradeGlobalClient,
} from "coinbase-api";
import { network, once, optional, requireMarket } from "./common.js";
import type { Quote, Reader } from "../model.js";

type AdvTradePublicProduct = Awaited<
  ReturnType<CBAdvancedTradeClient["getPublicProduct"]>
>;
type Details = NonNullable<AdvTradePublicProduct["future_product_details"]> & {
  funding_interval?: string;
  open_interest?: string;
  mark_price?: string;
  index_price?: string;
};
function isPerpetual(p: AdvTradePublicProduct, asset: string) {
  const d: Details | undefined = p.future_product_details;
  if (
    !d ||
    d.contract_root_unit?.toUpperCase() !== asset ||
    p.product_type !== "FUTURE" ||
    p.is_disabled ||
    p.trading_disabled
  )
    return false;
  const venue = (d.venue || p.product_venue)?.toUpperCase();
  if (!["CDE", "FCM", "INTX"].includes(venue)) return false;
  if (d.contract_expiry_type === "PERPETUAL") return true;
  return (
    venue !== "INTX" &&
    d.contract_expiry_type === "EXPIRING" &&
    !!d.funding_interval &&
    /\bPERP(?:ETUAL)?\b/i.test(
      [p.display_name, d.contract_display_name].join(" "),
    )
  );
}
export function coinbase(
  client = new CBAdvancedTradeClient({}, network),
  global = new CBAdvancedTradeGlobalClient({}, network),
): Reader {
  const discover = once(async () => {
    const products: AdvTradePublicProduct[] = [];
    for (let offset = 0; ;) {
      const page = await client.getPublicProducts({
        product_type: "FUTURE",
        get_all_products: true,
        limit: 250,
        offset,
      });
      products.push(...page.products);
      offset += page.products.length;
      if (
        !page.products.length ||
        offset >= page.num_products ||
        page.products.length < 250
      )
        return products;
    }
  });
  const globalMarkets = once(() =>
    global.getInstruments({ currency: "any", kind: "future", expired: false }),
  );
  const globalQuote = async (symbol: string): Promise<Quote> => {
    const market = requireMarket(
      (await globalMarkets()).find(
        (i) =>
          i.base_currency === symbol &&
          i.is_active &&
          i.kind === "future" &&
          i.settlement_period === "perpetual" &&
          (i.instrument_type ?? i.future_type) === "linear" &&
          i.quote_currency === "USDC",
      ),
    );
    const t = await global.getTicker({
      instrument_name: market.instrument_name,
    });
    return {
      instrument: market.instrument_name,
      openInterestBase: t.open_interest,
      markPrice: t.mark_price,
      indexPrice: t.index_price,
      lastPrice: t.last_price,
      volume24hUsd: t.stats.volume_usd,
    };
  };
  return async (symbol) => {
    const spot = optional(
      async () =>
        (await client.getPublicProduct({ product_id: symbol + "-USD" })).price,
    );
    const products = await optional(discover);
    let partial: Quote | undefined;
    for (const listed of products?.filter((p) => isPerpetual(p, symbol)) ??
      []) {
      const product =
        (await optional(() =>
          client.getPublicProduct({ product_id: listed.product_id }),
        )) ?? listed;
      const d: Details = {
        ...listed.future_product_details!,
        ...product.future_product_details,
      };
      const oi = d.open_interest || d.perpetual_details?.open_interest;
      if (!oi || !d.contract_size || !product.price) continue;
      const quote: Quote = {
        instrument: product.product_id,
        openInterestContracts: oi,
        contractSize: d.contract_size,
        markPrice: d.mark_price,
        indexPrice: d.index_price,
        lastPrice: product.price,
        volume24hUsd: product.approximate_quote_24h_volume,
      };
      if (quote.markPrice && quote.indexPrice)
        return { ...quote, spotPrice: await spot };
      partial ??= quote;
    }
    // Keep instrument prices and OI together. A local listing can lack a
    // public mark; retain it if the successor to INTX also lacks a quote.
    const quote = partial
      ? ((await optional(() => globalQuote(symbol))) ?? partial)
      : await globalQuote(symbol);
    return { ...quote, spotPrice: await spot };
  };
}

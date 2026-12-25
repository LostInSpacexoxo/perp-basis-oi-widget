# perp-basis-oi-widget

Install v0.1.0 from GitHub with Node.js 20 or later.

```sh
npm install -g github:LostInSpacexoxo/perp-basis-oi-widget
```

For a one-off invocation:

```sh
npx --yes --package=github:LostInSpacexoxo/perp-basis-oi-widget perp-basis-oi-widget --help
```

Compare perpetual futures open interest, venue OI share, mark/index deviation and spot-perp basis for BTC, ETH, SOL or another supported base asset. The Node process requests keyless public market data. The browser only requests widget assets and dashboard data. There are no credential settings, telemetry or postinstall scripts.

## Serve and embed

```sh
perp-basis-oi-widget serve --host 127.0.0.1 --port 8791 --symbols BTC,ETH,SOL --exchanges gateio,kucoin,coinbase,hyperliquid,kraken,htx,binance,bybit,okx,bitget --refresh-ms 15000
```

Open `http://127.0.0.1:8791/embed.html` for the standalone dashboard. To mount the widget in another page, use a script tag:

```html
<div id="perp-dashboard"></div>
<script
  src="http://127.0.0.1:8791/embed.js"
  data-target="#perp-dashboard"
  data-symbols="BTC,ETH,SOL"
  data-exchanges="gateio,kucoin,coinbase,hyperliquid,kraken,htx,binance,bybit,okx,bitget"
  data-theme="dark"
  data-view="overview"
  data-refresh-ms="15000"
></script>
```

Omit `data-target` to create a container at the script. Each instance has its own shadow root. For an iframe:

```html
<iframe
  src="http://127.0.0.1:8791/embed.html?symbols=BTC,ETH&amp;exchanges=binance,okx,bybit&amp;theme=light&amp;view=basis&amp;refresh-ms=15000"
  title="Perpetual futures open interest and basis"
  width="100%"
  height="560"
  style="border: 0"
></iframe>
```

Use a widget origin reachable by the viewer. For an HTTPS host page, use an HTTPS widget URL. Script attributes and iframe query parameters select from the symbols and exchanges configured on the server. Themes are `dark` and `light`. Views are `overview`, `oi`, `basis` and `deviation`. Select a symbol, choose a view, or select a table heading to change the sort order. Hover over a measurement to see its unrounded value.

## Snapshots and static export

```sh
perp-basis-oi-widget snapshot --symbols BTC,ETH,SOL
perp-basis-oi-widget snapshot --symbols BTC,ETH,SOL --json
perp-basis-oi-widget build-static --out ./public/perps
```

The static export captures one snapshot. To reproduce an existing dashboard or use an offline fixture, pass a dashboard JSON file:

```sh
perp-basis-oi-widget snapshot --symbols BTC,ETH,SOL --json > dashboard.json
perp-basis-oi-widget build-static --out ./public/perps --fixture dashboard.json
```

Serve the entire output directory over HTTP. Embed its `embed.js` or `embed.html` using the same options. Static embeds read `dashboard.json` once and calculate filtered shares and aggregates locally. Their timestamp identifies the captured snapshot.

## JSON and library API

| Route                | Response                                                                                                  |
| -------------------- | --------------------------------------------------------------------------------------------------------- |
| `GET /api/dashboard` | Timestamped snapshot. Optional `symbols` and `exchanges` query parameters accept comma-separated subsets. |
| `GET /embed.js`      | Embeddable browser script                                                                                 |
| `GET /embed.html`    | Standalone iframe page                                                                                    |
| `GET /widget.css`    | Widget stylesheet                                                                                         |
| `GET /healthz`       | Process health, independent of exchange availability                                                      |

```js
import { fetchDashboard } from "perp-basis-oi-widget";

const { timestamp, symbols, errors } = await fetchDashboard({
  symbols: ["BTC", "SOL"],
  exchanges: ["kucoin", "kraken", "hyperliquid"],
});
for (const { symbol, aggregate, venues } of symbols) {
  console.log(timestamp, symbol, aggregate.totalOpenInterestUsd, venues);
}
console.log(errors);
```

Each symbol has an `aggregate` and a `venues` array. Available rows identify the selected instrument, OI in base units, contract count and size where reported, USD notional, mark, index, last and spot prices, 24h USD volume and derived metrics. An unavailable row carries an error message. The top-level `errors` array identifies the affected exchange and symbol. Missing measurements are JSON `null`. The server shares concurrent requests and refreshes on demand after the cache interval.

### Reading the numbers

All monetary calculations use `decimal.js` at 64 significant digits. The SDK transport preserves decimal literals and unsafe integers before arithmetic. JSON measurements are decimal strings.

| Metric                       | Calculation                                                                                                                                                          |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `openInterestUsd`            | Reported USD notional, or base OI × mark. Use last trade for valuation if mark is missing. Contract-denominated OI converts to base using the instrument multiplier. |
| `oiSharePct`                 | Venue OI USD / selected responding venues’ total OI USD × 100                                                                                                        |
| `markIndexDeviationBps`      | (Mark − index) / index × 10,000                                                                                                                                      |
| `spotPerpBasisBps`           | (Last perp trade − venue spot reference) / spot reference × 10,000                                                                                                   |
| `volumeToOiRatio`            | 24h volume USD / OI USD                                                                                                                                              |
| Weighted deviation and basis | Sum of (metric × venue OI USD) / sum of OI USD for venues reporting that metric                                                                                      |
| `basisDispersionBps`         | Highest basis − lowest basis among at least two reporting venues                                                                                                     |

Each exchange contributes one linear perpetual market per symbol. USD, USDT and USDC quote amounts are treated at dollar parity. A zero denominator yields `null`. The reporting count distinguishes an empty sum from measured zero open interest.

- Coinbase discovers public CDE/INTX products by underlying and perpetual metadata, including funded CDE perpetual-style listings with a dated identifier. If those listings lack usable OI, mark or index, it checks active linear USDC perpetuals through the pinned SDK’s Global Derivatives client. A missing mark or index leaves deviation unavailable. [Coinbase contract specifications](https://help.coinbase.com/en/derivatives/perpetual-style-futures/contract-specifications) · [Global Derivatives migration](https://docs.cdp.coinbase.com/coinbase-app/advanced-trade-apis/guides/derivatives/technical)
- Hyperliquid uses the oracle for index, the latest reported perp trade for basis, and the spot USDC midpoint when listed. BTC, ETH and SOL also match their UBTC, UETH and USOL spot references.
- HTX uses the most recent one-minute mark candle close. OKX uses quote turnover from the most recent 288 consecutive completed five-minute candles. Its 24h window ends on a five-minute boundary.

## Exchange SDKs

The widget uses the Siebly exchange SDKs because they provide typed clients, consistent endpoint coverage, and reliable request handling across all ten venues.

| Exchange    | Pinned npm SDK                                                                                 | Source                                                |
| ----------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Gate.io     | [gateio-api 1.8.0](https://www.npmjs.com/package/gateio-api/v/1.8.0)                           | [GitHub](https://github.com/sieblyio/gateio-api)      |
| KuCoin      | [kucoin-api 2.8.0](https://www.npmjs.com/package/kucoin-api/v/2.8.0)                           | [GitHub](https://github.com/sieblyio/kucoin-api)      |
| Coinbase    | [coinbase-api 1.5.0](https://www.npmjs.com/package/coinbase-api/v/1.5.0)                       | [GitHub](https://github.com/sieblyio/coinbase-api)    |
| Hyperliquid | [@siebly/hyperliquid-api 1.1.0](https://www.npmjs.com/package/@siebly/hyperliquid-api/v/1.1.0) | [GitHub](https://github.com/sieblyio/hyperliquid-api) |
| Kraken      | [@siebly/kraken-api 1.3.0](https://www.npmjs.com/package/@siebly/kraken-api/v/1.3.0)           | [GitHub](https://github.com/sieblyio/kraken-api)      |
| HTX         | [@siebly/htx-api 1.2.0](https://www.npmjs.com/package/@siebly/htx-api/v/1.2.0)                 | [GitHub](https://github.com/sieblyio/htx-api)         |
| Binance     | [binance 3.8.0](https://www.npmjs.com/package/binance/v/3.8.0)                                 | [GitHub](https://github.com/sieblyio/binance)         |
| Bybit       | [bybit-api 4.10.1](https://www.npmjs.com/package/bybit-api/v/4.10.1)                           | [GitHub](https://github.com/sieblyio/bybit-api)       |
| OKX         | [okx-api 3.3.1](https://www.npmjs.com/package/okx-api/v/3.3.1)                                 | [GitHub](https://github.com/sieblyio/okx-api)         |
| Bitget      | [bitget-api 3.4.0](https://www.npmjs.com/package/bitget-api/v/3.4.0)                           | [GitHub](https://github.com/sieblyio/bitget-api)      |

## Development

```sh
npm ci
npm run typecheck
npm run build
npm run lint
npm test
npm run verify:package
```

Tests use stubbed SDK responses, loopback HTTP and a browser DOM. Package verification installs the packed tarball in a temporary directory with lifecycle scripts disabled.

To run the public market probe explicitly, build first and then run:

```sh
PERP_OI_WIDGET_LIVE_DATA=1 npm run test:live
```

The probe prints OI USD, mark/index deviation and spot-perp basis for all ten venues. Exit status 1 indicates a venue-symbol failure. Without the opt-in variable it exits 2 before loading the clients.

[MIT license](LICENSE)

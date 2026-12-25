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

### Example live output

Captured from `perp-basis-oi-widget snapshot --symbols BTC` on 2026-12-25 (10/10 responding venues, keyless public data, total BTC linear perp OI $20.73B):

```text
┌─────────┬────────┬───────────────┬─────────────────────────────┬──────────────────────────────────────────────────────────────────────┬──────────────────────────────────────────────────────────────────────┬──────────────────────────────────────────────────────────────────────┬─────────────────────────────────────────────────────────────────────┐
│ (index) │ symbol │ exchange      │ OI USD                      │ Share %                                                              │ Deviation bps                                                        │ Basis bps                                                            │ Vol/OI                                                              │
├─────────┼────────┼───────────────┼─────────────────────────────┼──────────────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────────────────┤
│ 0       │ 'BTC'  │ 'gateio'      │ '4340985965.66016'          │ '20.93737729597342198741304721976420015426252340727500677567133941'  │ '-4.845531970188441402459684323914704064296201661568130729780833796' │ '-3.643695192751475696553064347657103991060801127116379624456482134' │ '0.941843693193841613238469321013916729638505691819679514326262138' │
│ 1       │ 'BTC'  │ 'kucoin'      │ '688184926.0992'            │ '3.319243038591419599712682492069052711357164241138502546652800834'  │ '1.418919479659354069799098409251597903723580721236164269988193214'  │ '11.97701871535834794151323855748867654956479445530910233156684129'  │ '0.51782653241845580323578488889919413756702939109908763738741134'  │
│ 2       │ 'BTC'  │ 'coinbase'    │ '104438860.656097'          │ '0.503727919697560273257664369444765266486176781653515843585528737'  │ '2.794850103885388462899276235085778607771749047573816953115174355'  │ '3.874393499444157189794851573058443798104605384009509175305065451'  │ '17.205884718688720402755129746854452820320272242978622537611524'   │
│ 3       │ 'BTC'  │ 'hyperliquid' │ '2442665273.88654'          │ '11.78142589073243340273615647232300434099176091469143260126043057'  │ '-4.270900593270598998868514961308879222574644614515799296009845337' │ '1.518971959777622505088556065255035392046662818604368563356320442'  │ '1.115146734826762284758891794369015892837844692428939757712782511' │
│ 4       │ 'BTC'  │ 'kraken'      │ '118415160.97111812300789'  │ '0.5711381981947237343441920290382669907797286678421087992882187662' │ '0.9660372520689280789231040970204518827367053039424281364495946408' │ '1.458440521959657914673127018015791669873885407087210691989515433'  │ '3.065913245288323589062199019686069626830916450894690244742571881' │
│ 5       │ 'BTC'  │ 'htx'         │ '75156244.3184'             │ '0.3624924512289678952775886297245794422264470080565782203287404382' │ '-3.101660553467346150520604644239170116212161679659016140154001161' │ '1.823006340010938038040065628228240393769369442362616216654175697'  │ '4.720014768025758416833583648488167747198321796018097180958615462' │
│ 6       │ 'BTC'  │ 'binance'     │ '5719182159.95748585172'    │ '27.58467215851037724547144765044885176561483328681700283462899271'  │ '-3.547566083406521295826370826923527768486757942911207659438517338' │ '-4.297124610339047787142752179783759297870484299909746214613745577' │ '2.093851282269529653150735614722911246302287178738607451317835979' │
│ 7       │ 'BTC'  │ 'bybit'       │ '3513754956.3'              │ '16.9474893094849361022512348681298301315287891132417593785363854'   │ '-4.305217449914654680876515554951030428596845228950735317781519626' │ '-4.533834753867421766050078633696512388096254931051303173886731044' │ '1.305635518108881279815499921860615377369478518293452801753078242' │
│ 8       │ 'BTC'  │ 'okx'         │ '1720854590.77800957641076' │ '8.299999613831463756223462258187657312235220524868408530928519977'  │ '-4.594611552917983147693484759855644186804356582337665492038368043' │ '-4.392170197607178061008660873859705582913850718838362064603358695' │ '4.492246243328321774761518043379064580786725975915906415919501877' │
│ 9       │ 'BTC'  │ 'bitget'      │ '2009550666.7110774325167'  │ '9.692434123754696003312524010869791884517356054415684469119043153'  │ '-3.497760185931136246958535210839169273368122188476716806112149878' │ '-5.450222147654674086632424510982713708715275578248736157639934403' │ '1.367339236927856551005714234988020065453886692834580349028229254' │
└─────────┴────────┴───────────────┴─────────────────────────────┴──────────────────────────────────────────────────────────────────────┴──────────────────────────────────────────────────────────────────────┴──────────────────────────────────────────────────────────────────────┴─────────────────────────────────────────────────────────────────────┘
```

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

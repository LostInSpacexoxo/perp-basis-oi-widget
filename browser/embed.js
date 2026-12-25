(() => {
  "use strict";
  const script = document.currentScript;
  const asset = (path) => new URL(path, script.src).href;
  const config = { ...script.dataset };
  if (script.hasAttribute("data-page")) {
    const query = new URLSearchParams(location.search);
    for (const [param, key] of [
      ["symbols", "symbols"],
      ["exchanges", "exchanges"],
      ["theme", "theme"],
      ["view", "view"],
      ["refresh-ms", "refreshMs"],
    ]) {
      if (query.has(param)) config[key] = query.get(param);
    }
  }
  const names = {
    gateio: "Gate.io",
    kucoin: "KuCoin",
    coinbase: "Coinbase",
    hyperliquid: "Hyperliquid",
    kraken: "Kraken",
    htx: "HTX",
    binance: "Binance",
    bybit: "Bybit",
    okx: "OKX",
    bitget: "Bitget",
  };
  const colors = {
    gateio: "#78a5ef",
    kucoin: "#49bf95",
    coinbase: "#558bff",
    hyperliquid: "#87cbbd",
    kraken: "#b497ec",
    htx: "#79bace",
    binance: "#eac064",
    bybit: "#db995f",
    okx: "#a7b3c5",
    bitget: "#62c4d6",
  };
  const columns = [
    ["exchange", "Venue"],
    ["openInterestUsd", "Open interest ($)"],
    ["oiSharePct", "OI share"],
    ["markIndexDeviationBps", "Mark / index"],
    ["spotPerpBasisBps", "Spot basis"],
    ["volumeToOiRatio", "24h vol / OI"],
  ];
  const views = {
    overview: columns.map((c) => c[0]),
    oi: ["exchange", "openInterestUsd", "oiSharePct", "volumeToOiRatio"],
    basis: ["exchange", "lastPrice", "spotPrice", "spotPerpBasisBps"],
    deviation: ["exchange", "markPrice", "indexPrice", "markIndexDeviationBps"],
  };
  const allColumns = [
    ...columns,
    ["lastPrice", "Last perp ($)"],
    ["spotPrice", "Spot ($)"],
    ["markPrice", "Mark ($)"],
    ["indexPrice", "Index ($)"],
  ];
  const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
  const compact = new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 2,
  });
  const price = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 9 });
  function el(tag, text, cls) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }
  function button(label, pressed, action) {
    const b = el("button", label);
    b.type = "button";
    b.setAttribute("aria-pressed", String(pressed));
    b.onclick = action;
    return b;
  }
  // API decimals use fixed notation. Compare magnitudes as strings to keep
  // adjacent large notionals distinct even when displayed at the same precision.
  function compare(a, b) {
    const negA = a.startsWith("-"),
      negB = b.startsWith("-");
    if (negA !== negB) return negA ? -1 : 1;
    const [ai, af = ""] = a.replace("-", "").split("."),
      [bi, bf = ""] = b.replace("-", "").split(".");
    const scale = Math.max(af.length, bf.length);
    const left = ai + af.padEnd(scale, "0"),
      right = bi + bf.padEnd(scale, "0");
    const magnitude =
      ai.length - bi.length || (left > right ? 1 : left < right ? -1 : 0);
    return negA ? -magnitude : magnitude;
  }
  const signed = (n) =>
    (compare(n, "0") > 0 ? "+" : "") + number.format(n) + " bps";
  function mount() {
    const host = el("div");
    const target = config.target && document.querySelector(config.target);
    if (target) target.append(host);
    else if (script.parentElement && document.body.contains(script))
      script.parentElement.insertBefore(host, script);
    else document.body.append(host);
    const root = host.attachShadow({ mode: "open" });
    const css = el("link");
    css.rel = "stylesheet";
    css.href = asset("widget.css");
    const page = el(
      "section",
      null,
      "panel " + (config.theme === "light" ? "light" : "dark"),
    );
    page.setAttribute("aria-label", "Perpetual futures dashboard");
    root.append(css, page);
    const header = el("header");
    const h1 = el("h2", "Perpetual futures");
    const status = el("span", "Loading…", "status");
    status.setAttribute("role", "status");
    header.append(h1, status);
    const content = el("div", null, "content");
    page.append(header, content);
    let payload,
      selected,
      view = Object.hasOwn(views, config.view) ? config.view : "overview";
    let sortKey = "openInterestUsd",
      direction = -1;
    const setView = (next) => {
      view = next;
      sortKey =
        { basis: "spotPerpBasisBps", deviation: "markIndexDeviationBps" }[
          next
        ] || "openInterestUsd";
      direction = -1;
    };
    setView(view);
    function render() {
      const current =
        payload.symbols.find((s) => s.symbol === selected) ??
        payload.symbols[0];
      if (!current) throw Error("Empty dashboard");
      selected = current.symbol;
      // Preserve keyboard focus when a poll or control redraws the table.
      const focus = root.activeElement?.dataset.control;
      content.replaceChildren();
      const tabs = el("div", null, "tabs");
      tabs.setAttribute("role", "group");
      tabs.setAttribute("aria-label", "Asset");
      for (const s of payload.symbols) {
        const b = button(s.symbol, s.symbol === selected, () => {
          selected = s.symbol;
          render();
        });
        b.dataset.control = "asset-" + s.symbol;
        tabs.append(b);
      }
      const a = current.aggregate;
      const stats = el("div", null, "stats");
      for (const [label, value] of [
        [
          "Total open interest",
          a.respondingVenues
            ? "$" + compact.format(a.totalOpenInterestUsd)
            : "—",
        ],
        [
          "Weighted basis",
          a.weightedSpotPerpBasisBps == null
            ? "—"
            : signed(a.weightedSpotPerpBasisBps),
        ],
        [
          "Weighted deviation",
          a.weightedMarkIndexDeviationBps == null
            ? "—"
            : signed(a.weightedMarkIndexDeviationBps),
        ],
        [
          "Basis dispersion",
          a.basisDispersionBps == null
            ? "—"
            : number.format(a.basisDispersionBps) + " bps",
        ],
      ]) {
        const metric = el("div");
        metric.append(el("span", label), el("strong", value));
        stats.append(metric);
      }
      const share = el("div", null, "allocation");
      const legend = el("div", null, "legend");
      for (const row of current.venues) {
        if (row.oiSharePct == null) continue;
        const segment = el("span");
        segment.style.width = row.oiSharePct + "%";
        segment.style.background = colors[row.exchange];
        segment.title =
          names[row.exchange] + " " + number.format(row.oiSharePct) + "%";
        share.append(segment);
        const item = el("span");
        const dot = el("i");
        dot.style.background = colors[row.exchange];
        item.append(dot, document.createTextNode(segment.title));
        legend.append(item);
      }
      const controls = el("div", null, "controls");
      const heading = el("h3", "Venue comparison");
      const viewsBar = el("div", null, "views");
      viewsBar.setAttribute("aria-label", "Metrics");
      viewsBar.setAttribute("role", "group");
      for (const [key, label] of [
        ["overview", "Overview"],
        ["oi", "OI"],
        ["basis", "Basis"],
        ["deviation", "Deviation"],
      ]) {
        const b = button(label, view === key, () => {
          setView(key);
          render();
        });
        b.dataset.control = key;
        viewsBar.append(b);
      }
      controls.append(heading, viewsBar);
      const table = el("table");
      table.setAttribute("aria-label", selected + " venue metrics");
      const head = el("thead"),
        tr = el("tr"),
        body = el("tbody");
      for (const key of views[view]) {
        const title = allColumns.find((c) => c[0] === key)[1],
          th = el("th");
        th.scope = "col";
        const sorted = sortKey === key;
        if (sorted)
          th.setAttribute(
            "aria-sort",
            direction === 1 ? "ascending" : "descending",
          );
        const b = el(
          "button",
          title + (sorted ? (direction === 1 ? " ↑" : " ↓") : ""),
        );
        b.type = "button";
        b.dataset.control = "sort-" + key;
        b.onclick = () => {
          direction = sorted ? -direction : key === "exchange" ? 1 : -1;
          sortKey = key;
          render();
        };
        th.append(b);
        tr.append(th);
      }
      head.append(tr);
      table.append(head, body);
      const rows = [...current.venues].sort((a, b) => {
        const x = a[sortKey],
          y = b[sortKey];
        if (x == null || y == null)
          return Number(x == null) - Number(y == null);
        return (
          direction *
          (sortKey === "exchange" ? x.localeCompare(y) : compare(x, y))
        );
      });
      for (const row of rows) {
        const r = el("tr");
        const venue = el("th");
        venue.scope = "row";
        const dot = el("i");
        dot.style.background = colors[row.exchange];
        venue.append(
          dot,
          document.createTextNode(names[row.exchange] || row.exchange),
        );
        r.append(venue);
        if (row.status === "unavailable") {
          const td = el("td");
          td.colSpan = views[view].length - 1;
          td.className = "missing";
          const badge = el("span", "Unavailable", "badge");
          badge.title = row.error;
          td.append(badge);
          r.append(td);
        } else
          for (const key of views[view].slice(1)) {
            const td = el("td"),
              v = row[key];
            if (v == null) {
              td.textContent = "—";
              td.setAttribute("aria-label", "Unavailable");
            } else {
              td.title = v;
              if (key.endsWith("Bps")) {
                td.textContent = signed(v);
                td.className =
                  compare(v, "0") > 0
                    ? "positive"
                    : compare(v, "0") < 0
                      ? "negative"
                      : "";
              } else if (key === "oiSharePct") {
                td.textContent = number.format(v) + "%";
                const bar = el("span", null, "bar"),
                  fill = el("i");
                fill.style.width = v + "%";
                fill.style.background = colors[row.exchange];
                bar.append(fill);
                td.append(bar);
              } else if (key === "volumeToOiRatio")
                td.textContent = number.format(v) + "×";
              else
                td.textContent = (
                  key === "openInterestUsd" ? compact : price
                ).format(v);
            }
            r.append(td);
          }
        body.append(r);
      }
      const scroll = el("div", null, "scroll");
      scroll.append(table);
      const coverage = el(
        "footer",
        a.respondingVenues +
          " of " +
          current.venues.length +
          " venues reporting",
      );
      content.append(tabs, stats, share, legend, controls, scroll, coverage);
      if (focus)
        Array.from(content.querySelectorAll("button"))
          .find((b) => b.dataset.control === focus)
          ?.focus();
    }
    const refresh = Number(config.refreshMs ?? 15000);
    async function update() {
      if (!host.isConnected) return;
      try {
        const url = new URL(config.fixture || "api/dashboard", script.src);
        if (!config.fixture)
          for (const key of ["symbols", "exchanges"])
            if (config[key]) url.searchParams.set(key, config[key]);
        const reply = await fetch(url.href, {
          credentials: "omit",
          cache: "no-store",
        });
        if (!reply.ok) throw Error("Request failed");
        let next = await reply.json();
        if (config.fixture && (config.symbols || config.exchanges)) {
          const { project, selection } = await import(asset("model.js"));
          next = project(
            next,
            selection({
              symbols:
                config.symbols?.split(",") ?? next.symbols.map((s) => s.symbol),
              exchanges:
                config.exchanges?.split(",") ??
                next.symbols[0].venues.map((r) => r.exchange),
            }),
          );
        }
        payload = next;
        render();
        status.textContent =
          (config.fixture ? "Snapshot" : "Updated") +
          " · " +
          new Date(payload.timestamp).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          });
      } catch {
        status.textContent = payload
          ? "Refresh failed · showing last update"
          : "Dashboard unavailable";
      }
      if (!config.fixture && host.isConnected)
        setTimeout(
          update,
          Number.isFinite(refresh) && refresh > 0
            ? Math.min(refresh, 2147483647)
            : 15000,
        );
    }
    update();
  }
  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount, { once: true });
})();

if (process.env.PERP_OI_WIDGET_LIVE_DATA !== "1") {
  console.error(
    "Set PERP_OI_WIDGET_LIVE_DATA=1 to request public exchange data.",
  );
  process.exitCode = 2;
} else {
  const { fetchDashboard } = await import("../dist/index.js");
  const data = await fetchDashboard();
  console.table(
    data.symbols.flatMap((s) =>
      s.venues.map((r) => ({
        symbol: s.symbol,
        exchange: r.exchange,
        "OI USD": r.openInterestUsd ?? "Unavailable",
        "Mark/index bps": r.markIndexDeviationBps ?? "—",
        "Basis bps": r.spotPerpBasisBps ?? "—",
        error: r.error ?? "",
      })),
    ),
  );
  if (data.errors.length) process.exitCode = 1;
}

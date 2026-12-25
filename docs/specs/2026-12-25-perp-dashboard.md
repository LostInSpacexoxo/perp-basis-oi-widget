# Perpetual futures dashboard v0.1.0

## Goal

Embed public open interest, premium and basis metrics for BTC, ETH, SOL and user-selected assets across ten perpetual venues.

## Decisions

- Use the pinned public SDK clients and normalize contract-denominated OI using the instrument specification. Use a venue-native spot reference when available. Report missing prices or volume as null.
- Serialize decimal measurements as strings. Weight each aggregate by the OI of venues reporting that metric. Return unavailable rows and contextual errors for individual failures.
- Share the engine between a bounded refresh cache on the local server and the snapshot CLI. Serve the same plain browser assets for script, iframe and static embedding.
- Keep production exchange calls behind an explicitly invoked application or opted-in probe. Use stubbed SDKs and loopback HTTP for verification.

## Acceptance criteria

All ten adapters select perpetual instruments, preserve units and expose comparable USD metrics. The dashboard supports filtering, sorting, views, responsive layouts and themes. The CLI serves, snapshots and exports portable assets. Package installation exposes an executable CLI, typed ESM exports and browser assets.

## Test plan

Exercise SDK-shaped fixtures for each venue, decimal calculations, missing data and isolated errors, loopback HTTP routes and browser interactions. Run typecheck, build, Prettier, offline tests, packed installation checks and the live probe opt-in guard. Verify a global Git dependency install can invoke the CLI.

## Implementation notes

Coinbase discovery recognizes funded CDE perpetual-style contracts and explicit CDE/INTX perpetuals. The pinned SDK also provides public Global Derivatives discovery if those products lack usable OI, mark or index. Retain the partial CDE/INTX row if Global Derivatives is unavailable. Leave unpublished mark or index prices empty. Use reported USD notional when present, otherwise value base OI at mark or last trade.

The server projects selections from one shared snapshot. Static export saves a snapshot or supplied fixture and ships the same decimal projection for browser-side selections. OKX rolling volume uses quote turnover from 288 consecutive completed five-minute candles.

Ship compiled release files in Git so GitHub installs can run the CLI without compiling during package installation. Test the Git installation from a local repository and isolated prefix.

Use the prebuild lifecycle for compilation and declare an empty build event. This keeps `npm run build` as the development entry point. npm's Git fetcher treats a nonempty build script as a request to prepare a dependency, even if the repository already contains dist. During a global install that nested npm invocation can link the global executable to a temporary clone that npm then deletes.

# Token Launch Radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/qingwaUU/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/qingwaUU/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Every pre-token protocol in the snapshot, ranked by the implied value of a token it has not launched yet — with honest uncertainty, launch odds fitted from the protocols that already launched, and a costed farm plan for every row.

Built for the [make.fun token-radar-01 bounty](https://make.fun/c/token-radar-01).

## What it does

`node main.ts` reads a sealed DeFiLlama snapshot and writes a ranked board of all 198 rankable pre-token protocols (the whole 40-protocol watchlist plus every other rankable protocol below the $50M floor), a dashboard, and a dossier.

- **Value model.** LAD median regression of log market cap on log TVL, fitted at runtime on the 94 launched peers (the exact least-absolute-deviations line, found by enumerating the lines through pairs of peers). log(mcap) = 10.700 + 0.307·log(TVL), R² 0.097. Held out against a flat-median baseline it wins ×1.16 leave-one-out and ×1.20 walk-forward; two more held-out checks agree (5-fold CV ×1.15, repeated 80/20 splits MAE 1.436).
- **Launch odds.** A current-status survival fit on all 758 protocols: the launch hazard declines with age (h0 0.001389/day, τ 1,151 days), times a fitted category multiplier and a fitted chain-group multiplier (nll 388.3, against 396.1 with the category term only and 429.6 with neither). Category: Lending ×2.16, Basis Trading ×2.03, Dexes ×1.60, Yield ×1.44, Risk Curators ×0.35, Onchain Capital Allocator ×0.52; categories with fewer than 10 protocols take ×1.00. Chain group: L2 ×1.49, Ethereum ×1.29, Solana ×0.95, other chains ×0.80. For the average category and chain the odds fall from ~79% at 45 days to ~35% at 1,500 days. Calibration: mean predicted 0.50 vs actual 0.51 launched (largest residual: Dexes, 0.55 vs 0.68). TVL and 7-day growth add nothing to the hazard and were left out — growth even points the wrong way.
- **Implied value.** Peer-implied FDV × launch odds × own-token share (0.65, a documented assumption), with P25–P75 and P10–P90 intervals from split-conformal quantiles of the absolute leave-one-out residuals (the (1 + 1/n) finite-sample level), widened up to 1.5× where peers are thin near the row's TVL. The intervals are wide on purpose: TVL explains only about a tenth of log market cap. A split-half check covered 50% of held-out peers in the P25–P75 band and 82% in the widened P10–P90 band (80% nominal). Each detail view shows the widened P10–P90 band and an airdrop-share sandbox.
- **Farm plans.** Every row carries ten concrete steps — a category action, a chain-specific move, a second qualifying action, weekly actions, a hold, points tracking, a safety check and a deposit-tier line — costed per chain (gas, time at $25/h, a 5%/year capital charge; a bridge deposit onto an L2 costs $3 of Ethereum gas; capital is at least enough that the gas stays under a quarter of the position) with a break-even airdrop share and a FARM / THIN / SKIP verdict. The tier line shows the verdict at $100, $500 and $2,000 of capital, so the reader sees where sizing up costs the verdict.
- **Integrity.** The dashboard accounts for all 758 protocols: ranked + live with market cap + live without + excluded by category, as versioned pools, as wrapped or staked.
- **Rejected terms.** Theil–Sen, category slopes, category slopes + intercepts, winsorised 7-day growth, ridge (all features), EB-shrunk category intercepts, Huber, LAD fitted on all 128 traded protocols, category intercepts, 7-day growth, age, chain count, category-median ratios, TVL-band medians, quadratic log TVL, weighted LAD (top half ×2), rank-rank OLS, LAD + growth winsorised ±20%, LAD + growth ±30% with an interaction, and EB category intercepts with stronger shrinkage (kappa=20) were all tried; each failed to beat the kept model on both held-out tests, and the dashboard lists them with their factors.

## Run it

```sh
node main.ts --input /input/snapshot.json --out /output
```

Node 22 standard library only — no flags, no build, no install. Deterministic: no clock, no unseeded randomness, fixed iteration order. Run it twice and the outputs are byte-identical.

Outputs: `board.json` (the 198-row board), `dashboard/` (the page: `index.html`, `app.css`, `app.js`, generated `data.js`), `screenshots/` (the three views), `dossier.json` (built by the kit's own `vendor/makefun-board.ts`, byte for byte the scorer's copy).

## Dashboard

Open `dashboard/index.html` after a run: ranked table with search (Ctrl+K), category / chain / verdict filters, sortable columns, per-protocol detail with the farm plan, CSV/JSON export, shareable hash URLs, and a self-check panel that runs the gate's checks on the data in the page.

## License

MIT. The file `vendor/makefun-board.ts` is make.fun's own dossier library, copied byte for byte from the official kit.

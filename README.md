# Token Launch Radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/qingwaUU/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/qingwaUU/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Every pre-token protocol in the snapshot, ranked by the implied value of a token it has not launched yet — with honest uncertainty, launch odds fitted from the protocols that already launched, and a costed farm plan for every row.

Built for the [make.fun token-radar-01 bounty](https://make.fun/c/token-radar-01).

## What it does

`node main.ts` reads a sealed DeFiLlama snapshot and writes a ranked board of all 198 rankable pre-token protocols (the whole 40-protocol watchlist plus every other rankable protocol below the $50M floor), a dashboard, and a dossier.

- **Value model.** Theil–Sen median regression of log market cap on log TVL, fitted at runtime on the 94 launched peers. log(mcap) = 8.231 + 0.451·log(TVL), R² 0.10. Held out against a flat-median baseline it wins ×1.14 leave-one-out and ×1.20 walk-forward.
- **Launch odds.** A current-status survival fit on all 758 protocols: the launch hazard declines with age (h0 0.001517/day, τ 1,311 days). Odds fall from ~85% at 45 days to ~47% at 1,500 days. TVL and growth add nothing to the hazard and were left out.
- **Implied value.** Peer-implied FDV × launch odds × own-token share (0.65, a documented assumption), with P25–P75 and P10–P90 intervals from the fit's leave-one-out residuals. The intervals are wide on purpose: TVL explains only a sixth of log market cap.
- **Farm plans.** Every row carries six concrete steps, costed per chain (gas, time at $25/h, a 5%/year capital charge) with a break-even airdrop share and a FARM / THIN / SKIP verdict.
- **Integrity.** The dashboard accounts for all 758 protocols: ranked + live with market cap + live without + excluded by category, as versioned pools, as wrapped or staked.
- **Rejected terms.** Category intercepts, 7-day growth, age, chain count, category-median ratios, TVL-band medians and quadratic log TVL were all tried; each failed to beat the kept model on both held-out tests, and the dashboard lists them with their factors.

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

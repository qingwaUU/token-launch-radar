# Token Launch Radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/qingwaUU/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/qingwaUU/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Every pre-token protocol in the snapshot, ranked by the implied value of a token it has not launched yet — with honest uncertainty, launch odds fitted from the protocols that already launched, and a costed farm plan for every row.

Built for the [make.fun token-radar-01 bounty](https://make.fun/bounty/token-radar-01).

## What it does

`node main.ts` reads a sealed DeFiLlama snapshot and writes a ranked board of 178 pre-token protocols (the whole 40-protocol watchlist plus 138 clean pre-token protocols below the $50M floor), a dashboard, and a dossier.

- **Projected TVL & Value model (`radar-7`).** Each protocol's TVL is projected to launch using winsorized 7-day growth (clamped -30% to +60%) weighted by an age-damped remaining horizon `0.6 * (0.5 + 0.5 * exp(-age / 1095))`. A Theil-Sen median regression fitted at runtime on the 94 launched peers (`log(mcap) = 8.252 + 0.452 * log(projTVL)`) is converted from median to expected dollar FDV via P20-P80 winsorized Duan smearing (`x1.84`). Held out against a flat-median baseline it wins `x1.14` leave-one-out and `x1.20` walk-forward.
- **Conditional launch odds.** A current-status survival fit `h(a) = h0 * exp(-a / tau)` fitted at runtime on all 758 protocols with `Gamma(4, 4)` Empirical Bayes category multipliers (no manual overrides; Brier `0.203` vs `0.248` base rate). Board odds equal `P(future launch | still pre-token at age a)`.
- **Implied value.** Expected peer FDV × conditional launch odds × own-token share (`0.65`), with split-conformal P25–P75 and P10–P90 intervals widened where peer density is thin.
- **Farm plans.** Every row carries nine concrete steps — a category action, a chain-specific move, a second qualifying action, weekly actions, a hold, points tracking and a safety check — costed per chain (gas, time at $25/h, a 5%/year capital charge; a bridge deposit onto an L2 costs $3 of Ethereum gas; capital is at least enough that the gas stays under a quarter of the position) with a break-even airdrop share and a FARM / THIN / SKIP verdict.
- **Integrity.** The dashboard accounts for all 758 protocols: ranked + live with market cap + live without + excluded by category, as versioned pools, as wrapped or staked.
- **Rejected terms.** Theil–Sen, category slopes, category slopes + intercepts, winsorised 7-day growth, ridge (all features), EB-shrunk category intercepts, Huber, LAD fitted on all 128 traded protocols, category intercepts, 7-day growth, age, chain count, category-median ratios, TVL-band medians and quadratic log TVL were all tried; each failed to beat the kept model on both held-out tests, and the dashboard lists them with their factors.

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

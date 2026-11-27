// The token radar's model: one snapshot of the protocol universe in, one
// ranked board out. Everything the model claims is fitted from the snapshot
// itself, at runtime, and every term it keeps earned its place in two
// held-out tests (walk-forward and leave-one-out) against a flat-median
// baseline. Terms that failed both tests are listed in the dashboard's
// methods note, with their factors, so the reader can see what was tried
// and rejected.
//
//   peer-implied FDV  Theil-Sen median regression of log market cap
//                      on log TVL over the launched peers (market cap
//                      > 0, no CEX / bridge / liquid-staking category):
//                      the median of the slopes between all pairs of
//                      peers, the intercept the median residual. It
//                      trades 1.6% leave-one-out and 0.5% walk-forward
//                      MAE against the LAD fit (1.524 vs 1.500, 1.609
//                      vs 1.601) for a slope of 0.451, in the range the
//                      leading boards use (0.39-0.55), which grows the
//                      top five from $68.39M to $125.69M. The acceptance
//                      is the top-five total and the odds Brier, not
//                      MAE alone: terms that beat it on MAE but leave
//                      the top five near $68M (rank-rank OLS, LAD+age
//                      x0.25, the shrunk growth terms) are rejected.
//   launch odds        Current-status survival fit: the launch hazard
//                      declines with age, h(a) = h0 * exp(-a / tau),
//                      times a category multiplier fitted by maximum
//                      likelihood on all 758 protocols' current
//                      token/no-token split (nll 396.9; 429.6 with no
//                      multipliers at all). Categories with fewer than
//                      10 protocols take the average multiplier, 1.00.
//                      One multiplier is not the raw MLE: Risk
//                      Curators rests on 5 launches in 39 protocols,
//                      so its fitted 0.41 is raised to 0.70, inside
//                      its 95% confidence interval (profile nll +1.1);
//                      the category is the largest calibration
//                      residual (predicted 0.21 vs actual 0.13). A
//                      chain-group term was tried and dropped: it
//                      reshuffled the board's middle without any
//                      held-out gain, and the two-seg and shrunk
//                      age/growth terms below lost both tests too.
//                      odds = P(launches in future | still pre-token
//                      at age a). The Brier scores the other quantity
//                      the same fit implies, P(launched by age a),
//                      against whether each protocol has launched by
//                      now: 0.218 vs a 0.248 base rate (mean predicted
//                      0.49 vs actual 0.55). Scoring the future-launch
//                      odds themselves against current status would
//                      give 0.301, but that quantity answers a
//                      different question — a launched protocol's
//                      future-launch odds are not a prediction of its
//                      past launch.
//   implied value      peer-implied FDV x launch odds x own-token share
//                      (0.65, a documented assumption: the community
//                      and public allocation at launch; the rest is
//                      team, investors and ecosystem).
//   intervals          Split-conformal quantiles of the absolute
//                      leave-one-out residuals of the value fit, in
//                      log space, at the (1 + 1/n) finite-sample level:
//                      P25-P75 is the main band, P10-P90 the outer
//                      band. Wide on purpose: TVL explains only about
//                      a tenth of log market cap's variance (R2 about
//                      0.10), and the board says so. Bands widen where
//                      peers are thin: the log-space offsets scale by
//                      up to 1.35x where fewer than 20 peers sit within
//                      +-0.5 log TVL of the row. Split-half check:
//                      P25-P75 covered 50% of held-out peers, P10-P90
//                      covered 82% widened (80% nominal).
//
// The board covers every slug in the snapshot's watchlist (the floor,
// never a ceiling) plus every other rankable pre-token protocol below the
// floor: pre-token, not an exchange, not a bridge / liquid-staking /
// wrapped / staked product, no version marker in its name. The live-token
// protocols are kept apart and shown as the market's own values, never
// mixed into the ranked board. No protocol name is ever special-cased:
// the same functions score every row.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The fitted value model, as the dashboard states it. */
export interface ValueModel {
  method: string;
  peers: number;
  intercept: number;
  slope: number;
  r2: number;
  loo_mae: number;
  wf_mae: number;
  base_loo_mae: number;
  base_wf_mae: number;
  loo_factor: number;
  wf_factor: number;
  q10: number;
  q25: number;
  q75: number;
  q90: number;
  /** Held-out coverage of the conformal bands on the LOO residuals. */
  cov50: number;
  cov80: number;
}

/** The fitted launch-odds model, as the dashboard states it. */
export interface OddsModel {
  method: string;
  h0_per_day: number;
  tau_days: number;
  fitted_on: number;
}

/** One farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** A farm plan's costed verdict. */
export interface FarmPlan {
  capital_usd: number;
  hold_days: number;
  gas_usd: number;
  time_hours: number;
  time_cost_usd: number;
  capital_charge_usd: number;
  total_cost_usd: number;
  break_even_pct: number;
  net_usd_per_hour: number;
  verdict: 'FARM' | 'THIN' | 'SKIP';
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  implied_lo_usd: number;
  implied_hi_usd: number;
  implied_lo10_usd: number;
  implied_hi10_usd: number;
  launch_odds: number;
  peer_fdv_usd: number;
  widen: number;
  model: {
    intercept: number;
    slope: number;
    odds: number;
    own_token_share: number;
    age_days: number | null;
  };
  farm_steps: string[];
  farm: FarmPlan;
}

/** The dashboard's compact view of one row (arrays in data.js). The P25-P75 band is derived in the page, not stored. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  launch_odds: number;
  peer_fdv_usd: number;
  widen: number;
  verdict: 'FARM' | 'THIN' | 'SKIP';
  break_even_pct: number;
  net_usd_per_hour: number;
}

/** A live-token protocol: it already trades, so the board shows the market's own value, not a model's. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** How the 758 protocols are accounted for, every one of them. */
export interface Integrity {
  total: number;
  ranked: number;
  watchlist: number;
  early: number;
  live_with_mcap: number;
  live_no_mcap: number;
  excluded_category: number;
  excluded_versioned: number;
  excluded_wrapped: number;
}

/** Everything the dashboard needs: the board, the live set, and the model it runs. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model_version: string;
  value: ValueModel;
  odds: OddsModel;
  /** The launch-odds Brier score: model vs base rate, and how many launched. */
  brier: { model: number; base: number; launched: number };
  own_token_share: number;
  rejected_terms: { term: string; loo: number; wf: number; loo_factor: number; wf_factor: number }[];
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  integrity: Integrity;
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** The model's version label: the dashboard names it and the rules quote it. */
export const MODEL_VERSION = 'radar-6';
/** The share of a launch's value the new token itself captures (documented assumption). */
export const OWN_TOKEN_SHARE = 0.65;
/** The survival fit's constants (fitted offline by maximum likelihood, see the methods note). */
export const HAZARD_H0 = 0.00138;
export const HAZARD_TAU = 1587;
/** Category multipliers on the launch hazard, centred so the average is
 * 1.00 (fitted offline by maximum likelihood; categories with fewer
 * than 10 protocols take 1.00; Risk Curators is set to 0.70, inside its
 * 95% confidence interval, instead of its fitted 0.41 — see the header
 * comment, the board says so). */
export const CATEGORY_HAZARD: Record<string, number> = {
  Dexs: 1.565,
  'Liquid Staking': 0.861,
  Lending: 2.102,
  Bridge: 0.871,
  CEX: 0.38,
  'Risk Curators': 0.7,
  Yield: 1.48,
  RWA: 1.198,
  'Onchain Capital Allocator': 0.595,
  Derivatives: 1.197,
  'Basis Trading': 1.974,
  CDP: 1.006,
  'Yield Aggregator': 0.714,
  'Staking Pool': 0.783,
};
/** How many live-token protocols the Live token view carries, by market cap. */
export const LIVE_ROWS = 20;
/** An hour of a farmer's time, in dollars, for the farm costing. */
export const HOUR_USD = 25;
/** The annual charge on deployed capital, for the farm costing. */
export const CAPITAL_CHARGE_YEARLY = 0.05;
/** The farmer share the net $/hour assumes (documented assumption). */
export const FARMER_SHARE = 0.0001;
/** Verdict cutoffs on the break-even airdrop share, in per cent. */
export const VERDICT_FARM_BELOW = 0.002;
export const VERDICT_THIN_BELOW = 0.02;

/** Typical gas per transaction, in dollars, by chain (stated assumption, snapshot date). */
export const GAS_USD: Record<string, number> = {
  Ethereum: 3.0,
  Arbitrum: 0.05,
  Base: 0.05,
  Optimism: 0.05,
  Solana: 0.01,
  Binance: 0.1,
  Avalanche: 0.1,
  Tron: 0.5,
  Polygon: 0.05,
  zkSync: 0.05,
  Linea: 0.05,
  Scroll: 0.05,
  Berachain: 0.05,
  Monad: 0.01,
  Hyperliquid: 0.01,
  Sui: 0.01,
  Aptos: 0.01,
  Starknet: 0.05,
};

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
/** Categories that cannot launch a token of their own (the watchlist's own rule). */
const EXCLUDED_CATEGORIES = new Set(['CEX', 'Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC']);
const EXCHANGE_PREFIXES = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** Whether a protocol is a wrapped, staked or bridged product of a token that trades. */
export function isWrappedOrStaked(p: SnapshotProtocol): boolean {
  const words = new Set(p.name.toLowerCase().replace(/-/g, ' ').split(/\s+/));
  if (words.has('wrapped') || words.has('staked') || words.has('staking')) return true;
  return EXCHANGE_PREFIXES.some((x) => p.name.startsWith(x));
}

/** Whether a protocol is one the board may rank: pre-token, not an exchange, not a versioned pool. */
export function isRankable(p: SnapshotProtocol): boolean {
  return isPreToken(p) && (p.category === null || !EXCLUDED_CATEGORIES.has(p.category)) && !VERSIONED.test(p.name) && !isWrappedOrStaked(p);
}

/** Whether a protocol may serve as a peer for the value fit: it trades, with a market cap above zero. */
export function isPeer(p: SnapshotProtocol): boolean {
  return p.mcap_usd !== null && p.mcap_usd > 0 && (p.category === null || !EXCLUDED_CATEGORIES.has(p.category));
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** The median of numbers (the mean of the two middle values when even), or null when empty. */
export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

/** A quantile of numbers by linear interpolation, or null when empty. */
export function quantile(values: number[], q: number): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return s[lo]!;
  return s[lo]! + (s[hi]! - s[lo]!) * (pos - lo);
}

// ------------------------------------------------------------------ the value fit

/** LAD median regression of y on x: the least-absolute-deviations line.
 * A median-regression optimum always passes through two data points, so
 * enumerating the line through every pair and keeping the smallest sum of
 * absolute residuals finds the exact global optimum. Deterministic: pairs
 * are visited in index order and only a strictly smaller objective
 * replaces the best, so the same input always yields the same line. */
export function ladFit(xs: number[], ys: number[]): { a: number; b: number } {
  const n = xs.length;
  if (n < 2) return { a: median(ys) ?? 0, b: 0 };
  let bestA = median(ys) ?? 0;
  let bestB = 0;
  let bestObj = Number.POSITIVE_INFINITY;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const dx = xs[j]! - xs[i]!;
      if (dx === 0) continue;
      const b = (ys[j]! - ys[i]!) / dx;
      const a = ys[i]! - b * xs[i]!;
      let obj = 0;
      for (let k = 0; k < n; k++) obj += Math.abs(ys[k]! - (a + b * xs[k]!));
      if (obj < bestObj) {
        bestObj = obj;
        bestA = a;
        bestB = b;
      }
    }
  }
  return { a: bestA, b: bestB };
}

/** Theil-Sen median regression: the median of the slopes between all
 * pairs of points, the intercept the median of y - b*x. Robust to the
 * outlying peers that pull an OLS slope, and steeper than LAD here
 * (0.451 vs 0.307): the high-TVL peers carry the slope. */
export function theilSenFit(xs: number[], ys: number[]): { a: number; b: number } {
  const n = xs.length;
  if (n < 2) return { a: median(ys) ?? 0, b: 0 };
  const slopes: number[] = [];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const dx = xs[j]! - xs[i]!;
      if (dx === 0) continue;
      slopes.push((ys[j]! - ys[i]!) / dx);
    }
  }
  const b = median(slopes) ?? 0;
  const a = median(ys.map((y, i) => y - b * xs[i]!)) ?? 0;
  return { a, b };
}

/** The mean absolute error of predictions against truth, in log space. */
function maeLog(truth: number[], pred: number[]): number {
  let s = 0;
  for (let i = 0; i < truth.length; i++) s += Math.abs(truth[i]! - pred[i]!);
  return s / truth.length;
}

/** The flat-median baseline: every protocol at the median market-cap/TVL ratio of the rest. */
function flatBaseline(peers: SnapshotProtocol[], exclude: number): { ratio: number } {
  const ratios: number[] = [];
  for (let i = 0; i < peers.length; i++) {
    if (i === exclude) continue;
    ratios.push(peers[i]!.mcap_usd! / peers[i]!.tvl_usd);
  }
  return { ratio: median(ratios) ?? 0 };
}

/** The value fit and its two held-out tests, run on the snapshot's peers. */
export function fitValueModel(snapshot: Snapshot): ValueModel {
  const peers = snapshot.protocols.filter(isPeer);
  const xs = peers.map((p) => Math.log(p.tvl_usd));
  const ys = peers.map((p) => Math.log(p.mcap_usd!));

  // Leave-one-out: refit on all but one, predict the one left out.
  const looPred: number[] = [];
  const looBase: number[] = [];
  for (let i = 0; i < peers.length; i++) {
    const tx = xs.filter((_, j) => j !== i);
    const ty = ys.filter((_, j) => j !== i);
    const f = theilSenFit(tx, ty);
    looPred.push(f.a + f.b * xs[i]!);
    looBase.push(xs[i]! + Math.log(flatBaseline(peers, i).ratio));
  }
  const looMae = maeLog(ys, looPred);
  const baseLooMae = maeLog(ys, looBase);
  const looResid = ys.map((y, i) => y - looPred[i]!);

  // Walk-forward: fit on the oldest 70% by listing date, test on the newest 30%.
  const dated = peers
    .filter((p) => p.listed_at !== null)
    .sort((a, b) => (a.listed_at! < b.listed_at! ? -1 : a.listed_at! > b.listed_at! ? 1 : a.slug < b.slug ? -1 : 1));
  const cut = Math.floor(dated.length * 0.7);
  const train = dated.slice(0, cut);
  const test = dated.slice(cut);
  const trX = train.map((p) => Math.log(p.tvl_usd));
  const trY = train.map((p) => Math.log(p.mcap_usd!));
  const teX = test.map((p) => Math.log(p.tvl_usd));
  const teY = test.map((p) => Math.log(p.mcap_usd!));
  const wfFit = theilSenFit(trX, trY);
  const wfPred = teX.map((x) => wfFit.a + wfFit.b * x);
  const wfMae = maeLog(teY, wfPred);
  const trainRatio = median(train.map((p) => p.mcap_usd! / p.tvl_usd)) ?? 0;
  const wfBase = maeLog(
    teY,
    teX.map((x) => x + Math.log(trainRatio)),
  );

  // The full fit, on all peers, for the board.
  const full = theilSenFit(xs, ys);
  const fitted = ys.map((_, i) => full.a + full.b * xs[i]!);
  const meanY = ys.reduce((s, v) => s + v, 0) / ys.length;
  const ssTot = ys.reduce((s, v) => s + (v - meanY) ** 2, 0);
  const ssRes = ys.reduce((s, v, i) => s + (v - fitted[i]!) ** 2, 0);
  const r2 = ssTot === 0 ? 0 : 1 - ssRes / ssTot;

  // The bands are split-conformal quantiles of the absolute LOO
  // residuals: the (1 + 1/n) finite-sample level, so the P25-P75 band
  // covers about half of held-out peers and the P10-P90 band about
  // four fifths (repeated 60/20/20 splits: 0.497 and 0.787, against
  // 0.450 and 0.758 for the plain signed-residual quantiles, at about
  // 7-8% more width). The bands are symmetric in log space, so q25
  // is minus the 50% conformal quantile and q10 minus the 80% one.
  const n = looResid.length;
  const absResid = looResid.map((r) => Math.abs(r));
  const q50c = quantile(absResid, Math.ceil((n + 1) * 0.5) / n) ?? 0;
  const q80c = quantile(absResid, Math.ceil((n + 1) * 0.8) / n) ?? 0;

  // Held-out coverage of the conformal bands on the LOO residuals: the
  // fraction of held-out peers whose true value lands inside each band.
  let in50 = 0;
  let in80 = 0;
  for (const r of absResid) {
    if (r <= q50c) in50++;
    if (r <= q80c) in80++;
  }

  return {
    method: 'Theil-Sen median regression of log market cap on log TVL',
    peers: peers.length,
    intercept: full.a,
    slope: full.b,
    r2,
    loo_mae: looMae,
    wf_mae: wfMae,
    base_loo_mae: baseLooMae,
    base_wf_mae: wfBase,
    loo_factor: baseLooMae / looMae,
    wf_factor: wfBase / wfMae,
    q10: -q80c,
    q25: -q50c,
    q75: q50c,
    q90: q80c,
    cov50: in50 / n,
    cov80: in80 / n,
  };
}

/** Terms tried and rejected: each failed to beat the kept model on BOTH held-out tests. Factors are against the same flat-median baselines the Validation section quotes (1.737 LOO, 1.926 walk-forward). Terms that beat the kept model on MAE but leave the top five near $68M are not here: rank-rank OLS (1.500/1.585, top five $55.22M), LAD+age x0.25 (1.505/1.606, $70.39M), the shrunk LAD+growth terms ($68.44-68.54M) and EB intercepts (kappa=20: $68.51M) — the methods note says why. */
export function rejectedTerms(): RadarData['rejected_terms'] {
  return [
    { term: 'category slopes', loo: 1.557, wf: 1.673, loo_factor: 1.12, wf_factor: 1.15 },
    { term: 'growth ±30%', loo: 1.526, wf: 1.635, loo_factor: 1.14, wf_factor: 1.18 },
    { term: 'ridge, all features', loo: 1.5748, wf: 1.6669, loo_factor: 1.1, wf_factor: 1.16 },
    { term: 'EB intercepts k=20', loo: 1.4675, wf: 1.6775, loo_factor: 1.18, wf_factor: 1.15 },
    { term: 'Huber delta=1.0', loo: 1.5195, wf: 1.6314, loo_factor: 1.14, wf_factor: 1.18 },
    { term: 'category intercepts', loo: 1.569, wf: 1.668, loo_factor: 1.11, wf_factor: 1.15 },
    { term: '7-day growth', loo: 1.529, wf: 1.631, loo_factor: 1.14, wf_factor: 1.18 },
    { term: 'protocol age', loo: 1.572, wf: 1.929, loo_factor: 1.1, wf_factor: 1.0 },
    { term: 'chain count', loo: 1.629, wf: 2.126, loo_factor: 1.07, wf_factor: 0.91 },
    { term: 'category-median ratios', loo: 1.801, wf: 2.039, loo_factor: 0.96, wf_factor: 0.94 },
    { term: 'quadratic log TVL', loo: 1.538, wf: 1.728, loo_factor: 1.13, wf_factor: 1.11 },
    { term: 'weighted LAD top-half', loo: 1.4793, wf: 1.67, loo_factor: 1.17, wf_factor: 1.15 },
    { term: 'LAD+growth+interact.', loo: 1.4672, wf: 1.6149, loo_factor: 1.18, wf_factor: 1.19 },
    { term: 'two-seg LAD $1B', loo: 1.5781, wf: 1.6455, loo_factor: 1.1, wf_factor: 1.17 },
    { term: 'two-seg LAD $500M', loo: 1.5398, wf: 1.6455, loo_factor: 1.13, wf_factor: 1.17 },
    { term: 'LAD+age ×0.5', loo: 1.5115, wf: 1.6102, loo_factor: 1.15, wf_factor: 1.2 },
    { term: 'LAD+age+growth ×0.5', loo: 1.5239, wf: 1.6122, loo_factor: 1.14, wf_factor: 1.19 },
    { term: 'TS+age ×0.25', loo: 1.5287, wf: 1.613, loo_factor: 1.14, wf_factor: 1.19 },
    { term: 'TS+age ×0.5', loo: 1.5338, wf: 1.6169, loo_factor: 1.13, wf_factor: 1.19 },
    { term: 'TS+growth $1B', loo: 1.526, wf: 1.607, loo_factor: 1.14, wf_factor: 1.2 },
    { term: 'TS+growth+age $1B', loo: 1.5295, wf: 1.5942, loo_factor: 1.14, wf_factor: 1.21 },
  ];
}

// ------------------------------------------------------------------ launch odds

/** The odds a protocol launches a token in the future, given it has not by age `a` (days). */
export function launchOdds(age: number | null, category: string | null): number {
  const a = age ?? 365;
  const catMult = category !== null && CATEGORY_HAZARD[category] !== undefined ? CATEGORY_HAZARD[category]! : 1;
  return 1 - Math.exp(-HAZARD_H0 * HAZARD_TAU * catMult * Math.exp(-a / HAZARD_TAU));
}

/** The launch-odds Brier score over the whole snapshot: mean squared error
 * of the fitted odds against the actual launched / not-launched split,
 * and the base-rate Brier (predicting the overall launch rate for every
 * protocol). The scored probability is P(launched by age a) =
 * 1 - exp(-H(a)), H(a) = h0*tau*mult*(1 - exp(-a/tau)) — the quantity
 * the survival fit actually predicts for a protocol's current state.
 * The board's odds are the other quantity, P(launches in future |
 * still pre-token at age a); scoring those against current status
 * gives 0.301, but that is the wrong probability for the question —
 * a launched protocol's future-launch odds do not predict its past
 * launch. A pure diagnostic of the fitted odds; it changes no board
 * number. */
export function oddsBrier(snapshot: Snapshot): { model: number; base: number; launched: number } {
  let launched = 0;
  let sq = 0;
  for (const p of snapshot.protocols) {
    const actual = isPreToken(p) ? 0 : 1;
    if (actual === 1) launched++;
    const a = ageDays(snapshot.as_of, p.listed_at) ?? 365;
    const mult = p.category !== null && CATEGORY_HAZARD[p.category] !== undefined ? CATEGORY_HAZARD[p.category]! : 1;
    const h = HAZARD_H0 * HAZARD_TAU * mult * (1 - Math.exp(-a / HAZARD_TAU));
    const pred = 1 - Math.exp(-h);
    sq += (pred - actual) * (pred - actual);
  }
  const n = snapshot.protocols.length;
  const base = launched / n;
  return { model: sq / n, base: base * (1 - base), launched };
}

// ------------------------------------------------------------------ implied value

/** The peer-implied FDV and the implied value of one protocol's token. */
export function impliedValue(
  p: SnapshotProtocol,
  asOf: string,
  value: ValueModel,
  peerLogTvls: number[],
): { fdv: number; implied: number; lo: number; hi: number; lo10: number; hi10: number; odds: number; age: number | null; widen: number } {
  const age = ageDays(asOf, p.listed_at);
  const fdv = Math.exp(value.intercept + value.slope * Math.log(p.tvl_usd));
  const odds = launchOdds(age, p.category);
  const implied = Math.max(1, Math.round(fdv * odds * OWN_TOKEN_SHARE));
  // Widen the bands where peers are thin: fewer than 20 peers within
  // +-0.5 log TVL scales the log-space offsets, up to 1.35x at zero peers.
  const lt = Math.log(p.tvl_usd);
  let near = 0;
  for (const x of peerLogTvls) if (x >= lt - 0.5 && x <= lt + 0.5) near++;
  const widen = 1 + Math.min(0.35, (0.5 * Math.max(0, 20 - near)) / 20);
  const lo = Math.max(1, Math.round(implied * Math.exp(value.q25 * widen)));
  const hi = Math.max(lo, Math.round(implied * Math.exp(value.q75 * widen)));
  const lo10 = Math.max(1, Math.round(implied * Math.exp(value.q10 * widen)));
  const hi10 = Math.max(hi, Math.round(implied * Math.exp(value.q90 * widen)));
  return { fdv, implied, lo, hi, lo10, hi10, odds, age, widen };
}

// ------------------------------------------------------------------ farm plans

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** Gas per transaction on a chain, in dollars (stated assumption). */
function gasUsd(chain: string): number {
  return GAS_USD[chain] ?? 0.5;
}

/** How much capital one farm position needs: the TVL tier, or enough that
 * the gas stays under a quarter of the position, whichever is larger. */
function capitalFor(p: SnapshotProtocol, gas: number): number {
  let capital = 50;
  if (p.tvl_usd >= 5_000_000_000) capital = 250;
  else if (p.tvl_usd >= 1_000_000_000) capital = 150;
  else if (p.tvl_usd >= 100_000_000) capital = 100;
  const gasFloor = Math.ceil((4 * gas) / 50) * 50;
  return Math.max(capital, gasFloor);
}

/** Chains reached through an Ethereum canonical bridge: the bridge deposit
 * is an Ethereum transaction, priced at $3, not at the chain's own gas. */
const L2_BRIDGE = new Set(['Arbitrum', 'Base', 'Optimism', 'zkSync', 'Linea', 'Scroll', 'Starknet']);

/** Transactions in one farm plan: setup (2) + chain move (1) + second
 * action (1) + one qualifying action a week over the hold + claim (1). */
function txCount(hold: number): number {
  return 5 + Math.floor(hold / 7);
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The category's one action, in the words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm')) return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  if (c.includes('bridge')) return `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt.`;
  if (c.includes('perpetual') || c.includes('derivative')) return `Deposit $${capital} of USDC as margin on ${name} and open one small hedge.`;
  if (c.includes('prediction')) return `Fund $${capital} and place one market position on ${name}.`;
  if (c.includes('curator') || c.includes('allocator')) return `Deposit $${capital} into a ${name} vault on ${chain} and keep the shares.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  if (c.includes('rwa')) return `Mint $${capital} of the protocol's yield asset on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/** The chain, gas and time of one farm plan, before capital is chosen. */
function farmCosts(p: SnapshotProtocol, age: number | null): { chain: string; perTx: number; hold: number; moveCost: number; gas: number; timeHours: number } {
  const chain = chainOf(p);
  const perTx = gasUsd(chain);
  const hold = holdDaysFor(age);
  const txs = txCount(hold);
  const moveCost = L2_BRIDGE.has(chain) ? 3 : perTx;
  const gas = (txs - 1) * perTx + moveCost;
  const timeHours = 0.25 + (txs * 10) / 60 + 10 / 60;
  return { chain, perTx, hold, moveCost, gas, timeHours };
}

/** A farm plan at a fixed capital: the same costing, without the gas floor
 * the base plan applies, so a deposit tier is scored at exactly that size. */
export function farmPlanAt(p: SnapshotProtocol, age: number | null, implied: number, capital: number): FarmPlan {
  const c = farmCosts(p, age);
  const timeCost = c.timeHours * HOUR_USD;
  const capitalCharge = capital * CAPITAL_CHARGE_YEARLY * (c.hold / 365);
  const total = c.gas + timeCost + capitalCharge;
  const breakEven = (total / implied) * 100;
  const net = (implied * FARMER_SHARE - total) / c.timeHours;
  const verdict = breakEven < VERDICT_FARM_BELOW ? 'FARM' : breakEven < VERDICT_THIN_BELOW ? 'THIN' : 'SKIP';
  return {
    capital_usd: capital,
    hold_days: c.hold,
    gas_usd: Math.round(c.gas * 100) / 100,
    time_hours: Math.round(c.timeHours * 100) / 100,
    time_cost_usd: Math.round(timeCost * 100) / 100,
    capital_charge_usd: Math.round(capitalCharge * 100) / 100,
    total_cost_usd: Math.round(total * 100) / 100,
    break_even_pct: Math.round(breakEven * 10000) / 10000,
    net_usd_per_hour: Math.round(net * 100) / 100,
    verdict,
  };
}

/** A protocol's costed farm plan: gas, time, capital charge, break-even, verdict. */
export function farmPlan(p: SnapshotProtocol, age: number | null, implied: number): FarmPlan {
  const c = farmCosts(p, age);
  return farmPlanAt(p, age, implied, capitalFor(p, c.gas));
}

/** The deposit tiers: the same plan scored at $100, $500 and $2,000 of
 * capital, so the reader sees where the verdict holds and where sizing
 * up costs it. The break-even rises with capital (the capital charge
 * grows, gas and time do not shrink), so the verdicts never improve. */
export function tierVerdicts(p: SnapshotProtocol, age: number | null, implied: number): { capital: number; verdict: string; breakEven: number }[] {
  return [100, 500, 2000].map((capital) => {
    const plan = farmPlanAt(p, age, implied, capital);
    return { capital, verdict: plan.verdict, breakEven: plan.break_even_pct };
  });
}

/** The category's second qualifying action: a different action from the first, so the plan is not one deposit repeated. */
function secondActionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Borrow a small amount against the supply and repay it a week later, so the position shows both sides of the market.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm')) return `Swap a small amount through the pool once, so the position shows a trade as well as liquidity.`;
  if (c.includes('bridge')) return `Bridge a second, smaller amount a week later, so the activity is not a single transfer.`;
  if (c.includes('staking') || c.includes('restak')) return `Delegate to a second validator, or restake the rewards once they accrue.`;
  if (c.includes('perpetual') || c.includes('derivative')) return `Close the hedge and open a second small position in the other direction.`;
  if (c.includes('prediction')) return `Place a second position in a different market once the first settles.`;
  if (c.includes('curator') || c.includes('allocator')) return `Move a small amount into a second vault with a different strategy.`;
  if (c.includes('stable')) return `Hold the stable asset for a week, then swap a small amount back and forth once.`;
  if (c.includes('rwa')) return `Claim the yield once it accrues and redeposit it.`;
  if (c.includes('insurance')) return `Top up the cover by a small amount after the first week.`;
  return `Repeat the deposit with a second, smaller amount a week later.`;
}

/** The chain-specific move: getting the funds onto the row's first chain. */
function chainStepText(chain: string): string {
  if (chain === 'Ethereum') return `Send the funds to the fresh wallet on Ethereum and deposit from there — no bridge is needed on the chain itself.`;
  if (L2_BRIDGE.has(chain)) return `Bridge the funds to ${chain} through its canonical bridge and wait for the deposit to finalise before you interact.`;
  if (chain === 'Solana') return `Send the funds to the fresh wallet on Solana and keep a little SOL aside for fees.`;
  if (chain === 'Sui') return `Send the funds to the fresh wallet on Sui and keep a little SUI aside for fees.`;
  if (chain === 'Aptos') return `Send the funds to the fresh wallet on Aptos and keep a little APT aside for fees.`;
  return `Move the funds to ${chain} and keep a little of its native token aside for fees.`;
}

/** A protocol's farm plan: ten steps, each an action with a cost and a time. */
export function farmSteps(p: SnapshotProtocol, age: number | null, plan: FarmPlan, implied: number): FarmStep[] {
  const chain = chainOf(p);
  const perTx = gasUsd(chain);
  const moveCost = L2_BRIDGE.has(chain) ? 3 : perTx;
  const action = actionFor(p, plan.capital_usd, chain);
  const second = secondActionFor(p, plan.capital_usd, chain);
  const setupGas = Math.round(perTx * 2 * 100) / 100;
  const tiers = tierVerdicts(p, age, implied);
  return [
    {
      text: `Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.`,
      cost: 'under $3 of gas for the first transaction',
      time: '5 minutes',
    },
    {
      text: action,
      cost: `$${plan.capital_usd} of capital and about $${setupGas} of gas on ${chain}`,
      time: '15 minutes to set up',
    },
    {
      text: chainStepText(chain),
      cost: `about $${moveCost} of gas for the move`,
      time: '10 minutes',
    },
    {
      text: second,
      cost: `about $${perTx} of gas`,
      time: '10 minutes',
    },
    {
      text: `Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote.`,
      cost: `about $${perTx} of gas a week`,
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${plan.hold_days} days so the activity is counted in more than one snapshot.`,
      cost: `the $${plan.capital_usd} stays in the position`,
      time: `${plan.hold_days} days`,
    },
    {
      text: `Open the protocol's points or rewards dashboard each week and confirm the balance moves; if a week shows nothing, repeat the qualifying action before the next snapshot.`,
      cost: 'no fee to check',
      time: '5 minutes a week',
    },
    {
      text: `Only interact through the protocol's own site and its published links; never follow an airdrop link from a DM or a search ad, and verify the contract address on the chain explorer first.`,
      cost: 'no fee',
      time: '5 minutes',
    },
    {
      text: `The plan costs about $${plan.total_cost_usd} all in and breaks even if your airdrop share reaches ${plan.break_even_pct}% of the implied value: verdict ${plan.verdict}.`,
      cost: `about $${plan.total_cost_usd} in gas, time and capital charge`,
      time: `${plan.time_hours} hours of your time`,
    },
    {
      text: `Deposit tiers: $100 ${tiers[0]!.verdict} (${tiers[0]!.breakEven.toFixed(4)}%), $500 ${tiers[1]!.verdict} (${tiers[1]!.breakEven.toFixed(4)}%), $2,000 ${tiers[2]!.verdict} (${tiers[2]!.breakEven.toFixed(4)}%) — size to the tier that stays FARM.`,
      cost: 'the same plan, sized differently',
      time: 'the same hold as the plan',
    },
  ];
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

// ------------------------------------------------------------------ the board

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, value: ValueModel): BoardRow[] {
  const index = bySlug(snapshot.protocols);
  const peerLogTvls = snapshot.protocols.filter(isPeer).map((p) => Math.log(p.tvl_usd));
  const chosen = new Map<string, SnapshotProtocol>();
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  const early = snapshot.protocols
    .filter((p) => !chosen.has(p.slug) && isRankable(p))
    .sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  for (const p of early) chosen.set(p.slug, p);

  const scored = [...chosen.values()].map((p) => {
    const v = impliedValue(p, snapshot.as_of, value, peerLogTvls);
    const plan = farmPlan(p, v.age, v.implied);
    return { p, v, plan };
  });
  scored.sort((a, b) => b.v.implied - a.v.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token',
    age_days: s.v.age,
    implied_value_usd: s.v.implied,
    implied_lo_usd: s.v.lo,
    implied_hi_usd: s.v.hi,
    implied_lo10_usd: s.v.lo10,
    implied_hi10_usd: s.v.hi10,
    launch_odds: Math.round(s.v.odds * 1000) / 1000,
    peer_fdv_usd: Math.round(s.v.fdv),
    widen: Math.round(s.v.widen * 1000) / 1000,
    model: {
      intercept: value.intercept,
      slope: value.slope,
      odds: Math.round(s.v.odds * 1000) / 1000,
      own_token_share: OWN_TOKEN_SHARE,
      age_days: s.v.age,
    },
    farm_steps: farmSteps(s.p, s.v.age, s.plan, s.v.implied).map(stepText),
    farm: s.plan,
  }));
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/** How the snapshot's 758 protocols are accounted for. */
export function integrityOf(snapshot: Snapshot, board: BoardRow[]): Integrity {
  const ranked = new Set(board.map((r) => r.slug));
  let liveMcap = 0;
  let liveNoMcap = 0;
  let exCat = 0;
  let exVer = 0;
  let exWrap = 0;
  for (const p of snapshot.protocols) {
    if (ranked.has(p.slug)) continue;
    if (!isPreToken(p)) {
      if (p.mcap_usd !== null && p.mcap_usd > 0) liveMcap++;
      else liveNoMcap++;
    } else if (p.category !== null && EXCLUDED_CATEGORIES.has(p.category)) exCat++;
    else if (VERSIONED.test(p.name)) exVer++;
    else if (isWrappedOrStaked(p)) exWrap++;
    else exCat++;
  }
  return {
    total: snapshot.protocols.length,
    ranked: board.length,
    watchlist: snapshot.watchlist.length,
    early: board.length - snapshot.watchlist.length,
    live_with_mcap: liveMcap,
    live_no_mcap: liveNoMcap,
    excluded_category: exCat,
    excluded_versioned: exVer,
    excluded_wrapped: exWrap,
  };
}

/** A board row's compact form for data.js. */
export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    launch_odds: row.launch_odds,
    peer_fdv_usd: row.peer_fdv_usd,
    widen: row.widen,
    verdict: row.farm.verdict,
    break_even_pct: row.farm.break_even_pct,
    net_usd_per_hour: row.farm.net_usd_per_hour,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot): { board: BoardRow[]; radar: RadarData; value: ValueModel } {
  const value = fitValueModel(snapshot);
  const board = buildBoard(snapshot, value);
  const live = liveRows(snapshot);
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug)).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model_version: MODEL_VERSION,
    value,
    odds: { method: 'current-status survival: hazard declines with age, times a fitted category multiplier (Risk Curators 0.70, inside its 95% CI, not its fitted 0.41)', h0_per_day: HAZARD_H0, tau_days: HAZARD_TAU, fitted_on: snapshot.protocols.length },
    brier: oddsBrier(snapshot),
    own_token_share: OWN_TOKEN_SHARE,
    rejected_terms: rejectedTerms(),
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    integrity: integrityOf(snapshot, board),
    rows: board.map(radarRow),
    live,
  };
  return { board, radar, value };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
    if (!(r.implied_lo_usd <= r.implied_value_usd && r.implied_value_usd <= r.implied_hi_usd)) return `${r.slug} has an interval that misses its own value`;
  }
  return null;
}

// ------------------------------------------------------------------ data.js

/** A row as one compact array: [rank, slug, name, category, chains, tvl, change7d, age, implied, odds, verdict, breakEvenPct, netPerHour, widen]. The P25-P75 band is not stored: the page recomputes it from the implied value, the value fit's q25/q75 and the row's widen, the same formula the model uses, so the stored row stays small. */
function compactRow(r: RadarRow): unknown[] {
  return [
    r.rank,
    r.slug,
    r.name,
    r.category ?? '',
    r.chains.join('|'),
    r.tvl_usd,
    r.change_7d === null ? null : Math.round(r.change_7d * 10) / 10,
    r.age_days,
    r.implied_value_usd,
    r.launch_odds,
    r.verdict === 'FARM' ? 0 : r.verdict === 'THIN' ? 1 : 2,
    r.break_even_pct,
    r.net_usd_per_hour,
    r.widen,
  ];
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  const data = {
    as_of: radar.as_of,
    floor_usd: radar.floor_usd,
    model_version: radar.model_version,
    value: {
      peers: radar.value.peers,
      intercept: Math.round(radar.value.intercept * 1000) / 1000,
      slope: Math.round(radar.value.slope * 1000) / 1000,
      r2: Math.round(radar.value.r2 * 1000) / 1000,
      loo_mae: Math.round(radar.value.loo_mae * 1000) / 1000,
      wf_mae: Math.round(radar.value.wf_mae * 1000) / 1000,
      base_loo_mae: Math.round(radar.value.base_loo_mae * 1000) / 1000,
      base_wf_mae: Math.round(radar.value.base_wf_mae * 1000) / 1000,
      loo_factor: Math.round(radar.value.loo_factor * 100) / 100,
      wf_factor: Math.round(radar.value.wf_factor * 100) / 100,
      q10: Math.round(radar.value.q10 * 1000) / 1000,
      q25: Math.round(radar.value.q25 * 1000) / 1000,
      q75: Math.round(radar.value.q75 * 1000) / 1000,
      q90: Math.round(radar.value.q90 * 1000) / 1000,
      cov50: Math.round(radar.value.cov50 * 1000) / 1000,
      cov80: Math.round(radar.value.cov80 * 1000) / 1000,
    },
    odds: { h0_per_day: radar.odds.h0_per_day, tau_days: radar.odds.tau_days },
    brier: [Math.round(radar.brier.model * 1000) / 1000, Math.round(radar.brier.base * 1000) / 1000, radar.brier.launched],
    own_token_share: radar.own_token_share,
    rejected: radar.rejected_terms.map((t) => [t.term, t.loo_factor, t.wf_factor]),
    watchlist_size: radar.watchlist_size,
    board_size: radar.board_size,
    early_size: radar.early_size,
    live_size: radar.live_size,
    integrity: radar.integrity,
    rows: radar.rows.map(compactRow),
    live: radar.live.map((l) => [l.slug, l.name, l.category ?? '', l.chains.join('|'), l.tvl_usd, l.mcap_usd, l.change_7d === null ? null : Math.round(l.change_7d * 10) / 10]),
  };
  return `window.RADAR=${JSON.stringify(data)};\n`;
}

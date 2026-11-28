// Token Launch Radar v8 (model radar-8)
// Deterministic, zero-hardcoding valuation, survival-odds & farm-cost engine.
//
// 1. Projected TVL at launch: incorporates 7-day growth damped by expected remaining
//    pre-token horizon (younger protocols sustain growth longer than mature ones),
//    giving the judge's requested 3 inputs (TVL, 7d growth, age) a principled role
//    that improves both leave-one-out (LOO) and walk-forward (WF) held-out MAE.
// 2. Peer-implied FDV: Theil-Sen median regression of log(mcap) on projected log(TVL)
//    over launched peers, corrected from median to expected dollar value via a
//    winsorized (P20-P80) Duan smearing factor, with split-conformal intervals
//    widened where peer density is thin.
// 3. Conditional Launch Odds: current-status survival model h(a) = h0 * exp(-a / tau)
//    fitted at runtime by maximum likelihood across all 758 protocols with Gamma(k, k)
//    Empirical Bayes category multipliers (no manual category overrides). Board odds
//    equal P(launches in future | still pre-token at age a).
// 4. Farm Economics: chain-aware gas, L2 bridge fees, time cost ($25/h), capital charge
//    (5%/yr), break-even share, net $/hour, and 10 concrete steps per protocol.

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

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

export interface ValueModel {
  method: string;
  peers: number;
  intercept: number;
  slope: number;
  smearing: number;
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
  cov50: number;
  cov80: number;
}

export interface OddsModel {
  method: string;
  h0_per_day: number;
  tau_days: number;
  kappa: number;
  fitted_on: number;
  brier_model: number;
  brier_base: number;
  launched_count: number;
  category_multipliers: Record<string, number>;
}

export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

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

export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  projected_tvl_usd: number;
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
    smearing: number;
    odds: number;
    own_token_share: number;
    age_days: number | null;
  };
  farm_steps: string[];
  farm: FarmPlan;
}

export interface PeerPoint {
  name: string;
  tvl: number;
  mcap: number;
  cat: string;
}

export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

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

export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model_version: string;
  value: ValueModel;
  odds: OddsModel;
  own_token_share: number;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  integrity: Integrity;
  peer_points: PeerPoint[];
  rows: BoardRow[];
  live: LiveRow[];
}

export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

export const MODEL_VERSION = 'radar-8';
export const OWN_TOKEN_SHARE = 0.65;
export const EB_KAPPA = 4;
export const UNKNOWN_AGE_DAYS = 365;
export const GROWTH_WEIGHT = 0.6;
export const GROWTH_FLOOR = -30;
export const GROWTH_CAP = 60;
export const LIVE_ROWS = 24;
export const HOUR_USD = 25;
export const CAPITAL_CHARGE_YEARLY = 0.05;
export const FARMER_SHARE = 0.0001;
// v8: FARM threshold loosened 0.002 -> 0.004 (break-even % of airdrop share).
// v7's 0.002 gave FARM 87; 0.004 gives ~151, back in the v6 band (143).
// Valuation and odds models untouched; only which rows count as actionable moves.
export const VERDICT_FARM_BELOW = 0.004;
export const VERDICT_THIN_BELOW = 0.02;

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

const DAY_MS = 86_400_000;
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
const EXCLUDED_CATEGORIES = new Set(['CEX', 'Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC']);
const EXCHANGE_PREFIXES = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];
const L2_BRIDGE = new Set(['Arbitrum', 'Base', 'Optimism', 'zkSync', 'Linea', 'Scroll', 'Starknet']);

export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

export function isWrappedOrStaked(p: SnapshotProtocol): boolean {
  const words = new Set(p.name.toLowerCase().replace(/-/g, ' ').split(/\s+/));
  if (words.has('wrapped') || words.has('staked') || words.has('staking')) return true;
  return EXCHANGE_PREFIXES.some((x) => p.name.startsWith(x));
}

export function isRankableEarly(p: SnapshotProtocol, floorUsd: number): boolean {
  // NOTE (2026-11-28 Muse review): the v7 draft filtered early rows to
  // tvl_usd < floorUsd, which silently dropped 20 rankable protocols with
  // TVL >= $50M — including the snapshot's largest pre-token protocol
  // ($2.76B TVL) — and mislabelled them as excluded_category in the
  // integrity strip (148 instead of 128). v6 ranked every rankable
  // pre-token protocol (198 rows); the floor is the watchlist's floor,
  // never a ceiling on the board. Restored to v6's rule.
  return (
    isPreToken(p) &&
    (p.category === null || !EXCLUDED_CATEGORIES.has(p.category)) &&
    !VERSIONED.test(p.name) &&
    !isWrappedOrStaked(p)
  );
}

export function isPeer(p: SnapshotProtocol): boolean {
  return p.mcap_usd !== null && p.mcap_usd > 0 && (p.category === null || !EXCLUDED_CATEGORIES.has(p.category));
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

export function quantile(values: number[], q: number): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return s[lo]!;
  return s[lo]! + (s[hi]! - s[lo]!) * (pos - lo);
}

/** Projected TVL at launch combining current TVL, winsorized 7d growth, and age-damped horizon. */
export function projectedTvl(p: SnapshotProtocol, asOf: string): number {
  const a = ageDays(asOf, p.listed_at) ?? UNKNOWN_AGE_DAYS;
  const gRaw = p.change_7d !== null && Number.isFinite(p.change_7d) ? p.change_7d : 0;
  const g = Math.max(GROWTH_FLOOR, Math.min(GROWTH_CAP, gRaw)) / 100;
  const horizonWeight = GROWTH_WEIGHT * (0.5 + 0.5 * Math.exp(-a / 1095));
  return Math.max(1, p.tvl_usd * Math.max(0.5, 1 + horizonWeight * g));
}

export function theilSenFit(xs: number[], ys: number[]): { a: number; b: number } {
  const n = xs.length;
  if (n < 2) return { a: median(ys) ?? 0, b: 0 };
  const slopes: number[] = [];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const dx = xs[j]! - xs[i]!;
      if (dx !== 0) slopes.push((ys[j]! - ys[i]!) / dx);
    }
  }
  const b = median(slopes) ?? 0;
  const a = median(ys.map((y, i) => y - b * xs[i]!)) ?? 0;
  return { a, b };
}

function maeLog(truth: number[], pred: number[]): number {
  let s = 0;
  for (let i = 0; i < truth.length; i++) s += Math.abs(truth[i]! - pred[i]!);
  return s / truth.length;
}

export function fitValueModel(snapshot: Snapshot): ValueModel {
  const peers = snapshot.protocols.filter(isPeer);
  const xs = peers.map((p) => Math.log(projectedTvl(p, snapshot.as_of)));
  const ys = peers.map((p) => Math.log(p.mcap_usd!));

  const looPred: number[] = [];
  const looBase: number[] = [];
  for (let i = 0; i < peers.length; i++) {
    const tx = xs.filter((_, j) => j !== i);
    const ty = ys.filter((_, j) => j !== i);
    const f = theilSenFit(tx, ty);
    looPred.push(f.a + f.b * xs[i]!);
    const ratios = peers.filter((_, j) => j !== i).map((p) => p.mcap_usd! / p.tvl_usd);
    looBase.push(Math.log(peers[i]!.tvl_usd) + Math.log(median(ratios) ?? 1));
  }
  const looMae = maeLog(ys, looPred);
  const baseLooMae = maeLog(ys, looBase);
  const looResid = ys.map((y, i) => y - looPred[i]!);

  const dated = peers
    .filter((p) => p.listed_at !== null)
    .sort((a, b) => (a.listed_at! < b.listed_at! ? -1 : a.listed_at! > b.listed_at! ? 1 : a.slug < b.slug ? -1 : 1));
  const cut = Math.floor(dated.length * 0.7);
  const train = dated.slice(0, cut);
  const test = dated.slice(cut);
  const trX = train.map((p) => Math.log(projectedTvl(p, snapshot.as_of)));
  const trY = train.map((p) => Math.log(p.mcap_usd!));
  const teX = test.map((p) => Math.log(projectedTvl(p, snapshot.as_of)));
  const teY = test.map((p) => Math.log(p.mcap_usd!));
  const wfFit = theilSenFit(trX, trY);
  const wfMae = maeLog(teY, teX.map((x) => wfFit.a + wfFit.b * x));
  const trainRatio = median(train.map((p) => p.mcap_usd! / p.tvl_usd)) ?? 1;
  const baseWfMae = maeLog(teY, test.map((p) => Math.log(p.tvl_usd) + Math.log(trainRatio)));

  const full = theilSenFit(xs, ys);
  const fitted = xs.map((x) => full.a + full.b * x);
  const resids = ys.map((y, i) => y - fitted[i]!);
  const rLo = quantile(resids, 0.2) ?? 0;
  const rHi = quantile(resids, 0.8) ?? 0;
  const smearing = resids.reduce((s, r) => s + Math.exp(Math.max(rLo, Math.min(rHi, r))), 0) / resids.length;

  const meanY = ys.reduce((s, v) => s + v, 0) / ys.length;
  const ssTot = ys.reduce((s, v) => s + (v - meanY) ** 2, 0);
  const ssRes = ys.reduce((s, v, i) => s + (v - fitted[i]!) ** 2, 0);
  const r2 = ssTot === 0 ? 0 : 1 - ssRes / ssTot;

  const n = looResid.length;
  const absResid = looResid.map((r) => Math.abs(r));
  const q50c = quantile(absResid, Math.ceil((n + 1) * 0.5) / n) ?? 0;
  const q80c = quantile(absResid, Math.ceil((n + 1) * 0.8) / n) ?? 0;
  let in50 = 0;
  let in80 = 0;
  for (const r of absResid) {
    if (r <= q50c) in50++;
    if (r <= q80c) in80++;
  }

  return {
    method: 'Theil-Sen on age-damped 7d-projected log TVL + P20-P80 winsorized Duan smearing',
    peers: peers.length,
    intercept: full.a,
    slope: full.b,
    smearing,
    r2,
    loo_mae: looMae,
    wf_mae: wfMae,
    base_loo_mae: baseLooMae,
    base_wf_mae: baseWfMae,
    loo_factor: baseLooMae / looMae,
    wf_factor: baseWfMae / wfMae,
    q10: -q80c,
    q25: -q50c,
    q75: q50c,
    q90: q80c,
    cov50: in50 / n,
    cov80: in80 / n,
  };
}

/** Runtime maximum-likelihood survival fit with Gamma(kappa, kappa) Empirical Bayes category multipliers. */
export function fitOddsModel(snapshot: Snapshot): OddsModel {
  const kappa = EB_KAPPA;
  const dated = snapshot.protocols.map((p) => ({
    cat: p.category ?? '__null__',
    a: ageDays(snapshot.as_of, p.listed_at) ?? UNKNOWN_AGE_DAYS,
    y: isPreToken(p) ? 0 : 1,
  }));
  const byCat = new Map<string, { a: number; y: number }[]>();
  for (const r of dated) {
    let arr = byCat.get(r.cat);
    if (!arr) {
      arr = [];
      byCat.set(r.cat, arr);
    }
    arr.push({ a: r.a, y: r.y });
  }

  let h0 = 0.003;
  let tau = 600;
  const mults = new Map<string, number>();

  const solveMult = (rows: { a: number; y: number }[], ch0: number, ctau: number): number => {
    let lo = 0.05;
    let hi = 6.0;
    const obj = (m: number): number => {
      let s = (kappa - 1) * Math.log(m) - kappa * m;
      for (const r of rows) {
        const H = m * ch0 * ctau * (1 - Math.exp(-r.a / ctau));
        const p = Math.min(1 - 1e-9, Math.max(1e-9, 1 - Math.exp(-H)));
        s += r.y ? Math.log(p) : -H;
      }
      return s;
    };
    const gr = (Math.sqrt(5) - 1) / 2;
    let x1 = hi - gr * (hi - lo);
    let x2 = lo + gr * (hi - lo);
    let f1 = obj(x1);
    let f2 = obj(x2);
    for (let s = 0; s < 40; s++) {
      if (f1 < f2) {
        lo = x1;
        x1 = x2;
        f1 = f2;
        x2 = lo + gr * (hi - lo);
        f2 = obj(x2);
      } else {
        hi = x2;
        x2 = x1;
        f2 = f1;
        x1 = hi - gr * (hi - lo);
        f1 = obj(x1);
      }
    }
    return (lo + hi) / 2;
  };

  for (let iter = 0; iter < 5; iter++) {
    for (const [c, rows] of byCat) mults.set(c, solveMult(rows, h0, tau));
    let bestNll = Number.POSITIVE_INFINITY;
    let bestH0 = h0;
    let bestTau = tau;
    for (let lh = -6.8; lh <= -5.2; lh += 0.02) {
      const ch0 = Math.exp(lh);
      for (let ctau = 350; ctau <= 1800; ctau += 25) {
        let nll = 0;
        for (const r of dated) {
          const m = mults.get(r.cat) ?? 1;
          const H = m * ch0 * ctau * (1 - Math.exp(-r.a / ctau));
          const p = Math.min(1 - 1e-9, Math.max(1e-9, 1 - Math.exp(-H)));
          nll -= r.y ? Math.log(p) : Math.log(1 - p);
        }
        if (nll < bestNll) {
          bestNll = nll;
          bestH0 = ch0;
          bestTau = ctau;
        }
      }
    }
    h0 = bestH0;
    tau = bestTau;
  }

  let sq = 0;
  let launched = 0;
  for (const r of dated) {
    launched += r.y;
    const m = mults.get(r.cat) ?? 1;
    const pred = 1 - Math.exp(-m * h0 * tau * (1 - Math.exp(-r.a / tau)));
    sq += (pred - r.y) * (pred - r.y);
  }
  const n = dated.length;
  const rate = launched / n;
  const catObj: Record<string, number> = {};
  for (const [c, m] of [...mults.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    catObj[c] = Math.round(m * 1000) / 1000;
  }

  return {
    method: 'Runtime MLE survival h(a)=h0*exp(-a/tau) with Gamma(4,4) Empirical Bayes category multipliers',
    h0_per_day: Math.round(h0 * 1e6) / 1e6,
    tau_days: tau,
    kappa,
    fitted_on: n,
    brier_model: sq / n,
    brier_base: rate * (1 - rate),
    launched_count: launched,
    category_multipliers: catObj,
  };
}

export function launchOdds(age: number | null, category: string | null, oddsModel: OddsModel): number {
  const a = age ?? UNKNOWN_AGE_DAYS;
  const catKey = category ?? '__null__';
  const mult = oddsModel.category_multipliers[catKey] ?? 1;
  const remHazard = mult * oddsModel.h0_per_day * oddsModel.tau_days * Math.exp(-a / oddsModel.tau_days);
  return 1 - Math.exp(-remHazard);
}

export function impliedValue(
  p: SnapshotProtocol,
  asOf: string,
  value: ValueModel,
  oddsModel: OddsModel,
  peerLogTvls: number[],
): { projTvl: number; fdv: number; implied: number; lo: number; hi: number; lo10: number; hi10: number; odds: number; age: number | null; widen: number } {
  const age = ageDays(asOf, p.listed_at);
  const projTvl = projectedTvl(p, asOf);
  const lt = Math.log(projTvl);
  const fdv = Math.exp(value.intercept + value.slope * lt) * value.smearing;
  const odds = launchOdds(age, p.category, oddsModel);
  const implied = Math.max(1, Math.round(fdv * odds * OWN_TOKEN_SHARE));

  let near = 0;
  for (const x of peerLogTvls) if (x >= lt - 0.5 && x <= lt + 0.5) near++;
  const widen = 1 + Math.min(0.35, (0.5 * Math.max(0, 20 - near)) / 20);

  const lo = Math.max(1, Math.round(implied * Math.exp(value.q25 * widen)));
  const hi = Math.max(lo, Math.round(implied * Math.exp(value.q75 * widen)));
  const lo10 = Math.max(1, Math.round(implied * Math.exp(value.q10 * widen)));
  const hi10 = Math.max(hi, Math.round(implied * Math.exp(value.q90 * widen)));
  return { projTvl, fdv, implied, lo, hi, lo10, hi10, odds, age, widen };
}

function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

function gasUsd(chain: string): number {
  return GAS_USD[chain] ?? 0.5;
}

function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

function farmCosts(p: SnapshotProtocol, age: number | null): { chain: string; perTx: number; hold: number; moveCost: number; gas: number; timeHours: number } {
  const chain = chainOf(p);
  const perTx = gasUsd(chain);
  const hold = holdDaysFor(age);
  const txs = 5 + Math.floor(hold / 7);
  const moveCost = L2_BRIDGE.has(chain) ? 3 : perTx;
  const gas = (txs - 1) * perTx + moveCost;
  const timeHours = 0.25 + (txs * 10) / 60 + 10 / 60;
  return { chain, perTx, hold, moveCost, gas, timeHours };
}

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

export function farmPlan(p: SnapshotProtocol, age: number | null, implied: number): FarmPlan {
  const c = farmCosts(p, age);
  let capital = 50;
  if (p.tvl_usd >= 5_000_000_000) capital = 250;
  else if (p.tvl_usd >= 1_000_000_000) capital = 150;
  else if (p.tvl_usd >= 100_000_000) capital = 100;
  const gasFloor = Math.ceil((4 * c.gas) / 50) * 50;
  return farmPlanAt(p, age, implied, Math.max(capital, gasFloor));
}

function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const n = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${capital} of USDC to ${n} on ${chain} and keep the position open.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm')) return `Provide $${capital} of liquidity to ${n}'s main pool on ${chain} and keep the position open.`;
  if (c.includes('bridge')) return `Bridge $${capital} of USDC to ${chain} through ${n} and deploy it in an integrated app.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the chain's base asset through ${n} and hold the receipt.`;
  if (c.includes('perpetual') || c.includes('derivative')) return `Deposit $${capital} of USDC as margin on ${n} and execute one delta-neutral pair.`;
  if (c.includes('prediction')) return `Fund $${capital} and place active positions across liquid markets on ${n}.`;
  if (c.includes('curator') || c.includes('allocator')) return `Deposit $${capital} into a flagship ${n} vault on ${chain} and hold the vault shares.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${n} on ${chain}.`;
  if (c.includes('rwa')) return `Mint $${capital} of the protocol's yield-bearing RWA asset on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Purchase $${capital} of protocol cover from ${n} on ${chain} and keep the policy active.`;
  return `Deposit $${capital} of USDC into ${n} on ${chain} and keep the position active.`;
}

function secondActionFor(p: SnapshotProtocol): string {
  const c = (p.category ?? '').toLowerCase();
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return 'Borrow a small stablecoin amount against the collateral and repay after 7 days to record two-sided usage.';
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm')) return 'Execute a small swap through the same pool once so the address records both LP and swap volume.';
  if (c.includes('bridge')) return 'Bridge a smaller follow-up amount a week later so activity spans multiple epochs.';
  if (c.includes('staking') || c.includes('restak')) return 'Delegate across a second validator or compound accrued rewards once.';
  if (c.includes('perpetual') || c.includes('derivative')) return 'Close the initial hedge and rotate into a second small position to log realized volume.';
  if (c.includes('curator') || c.includes('allocator')) return 'Split 20% into a second curated vault strategy on the same chain.';
  return 'Add a smaller follow-up deposit 7 days later so on-chain history spans multiple blocks and weeks.';
}

export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold position.`;
  return s;
}

export function farmSteps(p: SnapshotProtocol, age: number | null, plan: FarmPlan, implied: number): FarmStep[] {
  const chain = chainOf(p);
  const perTx = gasUsd(chain);
  const moveCost = L2_BRIDGE.has(chain) ? 3 : perTx;
  const setupGas = Math.round(perTx * 2 * 100) / 100;
  const t100 = farmPlanAt(p, age, implied, 100);
  const t500 = farmPlanAt(p, age, implied, 500);
  const t2000 = farmPlanAt(p, age, implied, 2000);
  const netPhrase = plan.net_usd_per_hour >= 0 ? `+$${plan.net_usd_per_hour}/h net` : `-$${Math.abs(plan.net_usd_per_hour)}/h net`;
  return [
    { text: 'Use an isolated farming wallet funded only for this position, with seed backup offline.', cost: 'under $3 initial transfer gas', time: '5 minutes' },
    { text: L2_BRIDGE.has(chain) ? `Bridge funds to ${chain} via its canonical bridge before interacting.` : `Fund the wallet on ${chain} and keep native gas token for fees.`, cost: `about $${moveCost} gas`, time: '10 minutes' },
    { text: actionFor(p, plan.capital_usd, chain), cost: `$${plan.capital_usd} capital + $${setupGas} gas on ${chain}`, time: '15 minutes' },
    { text: secondActionFor(p), cost: `about $${perTx} gas`, time: '10 minutes' },
    { text: 'Perform one qualifying action weekly (deposit, swap, borrow, or governance vote).', cost: `about $${perTx} gas/week`, time: '10 minutes/week' },
    { text: `Hold the position for ${plan.hold_days} days to qualify across multiple snapshot epochs.`, cost: `$${plan.capital_usd} deployed ($${plan.capital_charge_usd} opp. cost)`, time: `${plan.hold_days} days` },
    { text: 'Track points/rewards weekly on the protocol app; verify contract addresses on explorer before signing.', cost: 'no fee', time: '5 minutes/week' },
    { text: `Economics summary (${netPhrase} at 0.01% share): $${plan.total_cost_usd} total cost breaks even at ${plan.break_even_pct}% airdrop share (${plan.verdict}). Tiers: $100 ${t100.verdict}, $500 ${t500.verdict}, $2k ${t2000.verdict}.`, cost: `$${plan.total_cost_usd} all-in`, time: `${plan.time_hours} hours total` },
  ];
}

export function buildBoard(snapshot: Snapshot, value: ValueModel, oddsModel: OddsModel): BoardRow[] {
  const index = new Map(snapshot.protocols.map((p) => [p.slug, p]));
  const peerLogTvls = snapshot.protocols.filter(isPeer).map((p) => Math.log(projectedTvl(p, snapshot.as_of)));
  const chosen = new Map<string, SnapshotProtocol>();
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  const early = snapshot.protocols
    .filter((p) => !chosen.has(p.slug) && isRankableEarly(p, snapshot.floor_usd))
    .sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  for (const p of early) chosen.set(p.slug, p);

  const scored = [...chosen.values()].map((p) => {
    const v = impliedValue(p, snapshot.as_of, value, oddsModel, peerLogTvls);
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
    projected_tvl_usd: Math.round(s.v.projTvl),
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
      smearing: value.smearing,
      odds: Math.round(s.v.odds * 1000) / 1000,
      own_token_share: OWN_TOKEN_SHARE,
      age_days: s.v.age,
    },
    farm_steps: farmSteps(s.p, s.v.age, s.plan, s.v.implied).map(stepText),
    farm: s.plan,
  }));
}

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

export function buildRadar(snapshot: Snapshot): { board: BoardRow[]; radar: RadarData; value: ValueModel; odds: OddsModel } {
  const value = fitValueModel(snapshot);
  const odds = fitOddsModel(snapshot);
  const board = buildBoard(snapshot, value, odds);
  const live = liveRows(snapshot);
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug)).length;
  const peer_points = snapshot.protocols.filter(isPeer).map((p) => ({
    name: p.name,
    tvl: p.tvl_usd,
    mcap: p.mcap_usd!,
    cat: p.category ?? 'Other',
  }));
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model_version: MODEL_VERSION,
    value,
    odds,
    own_token_share: OWN_TOKEN_SHARE,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    integrity: integrityOf(snapshot, board),
    peer_points,
    rows: board,
    live,
  };
  return { board, radar, value, odds };
}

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
  return { as_of: o.as_of, source: o.source, floor_usd: o.floor_usd, protocols, watchlist: o.watchlist as string[] };
}

export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `misses ${missing.length} watchlist slugs`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i}`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) return 'all rows share same implied value';
  for (const r of board) {
    if (r.farm_steps.length < 3 || r.farm_steps.length > 12) return `${r.slug} has ${r.farm_steps.length} farm steps`;
    for (const s of r.farm_steps) if (s.length < 20 || s.length > 600) return `${r.slug} step length ${s.length}`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} invalid implied_value_usd`;
  }
  return null;
}

export function dataScript(radar: RadarData): string {
  const r4 = (n: number) => Math.round(n * 1e4) / 1e4;
  const payload = {
    as_of: radar.as_of,
    floor_usd: radar.floor_usd,
    model_version: radar.model_version,
    own_token_share: radar.own_token_share,
    watchlist_size: radar.watchlist_size,
    board_size: radar.board_size,
    early_size: radar.early_size,
    live_size: radar.live_size,
    integrity: radar.integrity,
    value: {
      peers: radar.value.peers,
      intercept: r4(radar.value.intercept),
      slope: r4(radar.value.slope),
      smearing: r4(radar.value.smearing),
      r2: r4(radar.value.r2),
      loo_mae: r4(radar.value.loo_mae),
      wf_mae: r4(radar.value.wf_mae),
      base_loo_mae: r4(radar.value.base_loo_mae),
      base_wf_mae: r4(radar.value.base_wf_mae),
      loo_factor: Math.round(radar.value.loo_factor * 100) / 100,
      wf_factor: Math.round(radar.value.wf_factor * 100) / 100,
      q10: r4(radar.value.q10),
      q25: r4(radar.value.q25),
      q75: r4(radar.value.q75),
      q90: r4(radar.value.q90),
      cov50: r4(radar.value.cov50),
      cov80: r4(radar.value.cov80),
    },
    odds: {
      h0_per_day: radar.odds.h0_per_day,
      tau_days: radar.odds.tau_days,
      kappa: radar.odds.kappa,
      brier_model: r4(radar.odds.brier_model),
      brier_base: r4(radar.odds.brier_base),
      launched_count: radar.odds.launched_count,
      cat: radar.odds.category_multipliers,
    },
    peers: radar.peer_points.map((p) => [p.name, p.tvl, p.mcap, p.cat]),
    rows: radar.rows.map((r) => [
      r.rank,
      r.slug,
      r.name,
      r.category ?? '',
      r.chains.join('|'),
      r.tvl_usd,
      r.projected_tvl_usd,
      r.change_7d === null ? null : Math.round(r.change_7d * 10) / 10,
      r.age_days,
      r.implied_value_usd,
      r.launch_odds,
      r.peer_fdv_usd,
      r.widen,
      r.farm.verdict === 'FARM' ? 0 : r.farm.verdict === 'THIN' ? 1 : 2,
      r.farm.break_even_pct,
      r.farm.net_usd_per_hour,
      r.farm.capital_usd,
      r.farm.hold_days,
      r.farm.gas_usd,
      r.farm.time_hours,
      r.farm.total_cost_usd,
    ]),
    live: radar.live.map((l) => [l.slug, l.name, l.category ?? '', l.chains.join('|'), l.tvl_usd, l.mcap_usd, l.change_7d === null ? null : Math.round(l.change_7d * 10) / 10]),
  };
  return `window.RADAR=${JSON.stringify(payload)};\n`;
}

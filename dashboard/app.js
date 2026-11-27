// Token Launch Radar: the whole page renders from window.RADAR (data.js).
// No fetch, no network. Rows are compact arrays:
// [rank, slug, name, category, chains, tvl, change7d, age, implied, lo, hi, odds, verdict, breakEvenPct, netPerHour, widen]
// verdict: 0 FARM, 1 THIN, 2 SKIP. Live rows: [slug, name, category, chains, tvl, mcap, change7d].
(function () {
  'use strict';
  var D = window.RADAR;
  if (!D) { document.getElementById('count').textContent = 'No data loaded.'; return; }
  var V = ['FARM', 'THIN', 'SKIP'];
  var GAS = { Ethereum: 3, Arbitrum: 0.05, Base: 0.05, Optimism: 0.05, Solana: 0.01, Binance: 0.1, Avalanche: 0.1, Tron: 0.5, Polygon: 0.05, zkSync: 0.05, Linea: 0.05, Scroll: 0.05, Berachain: 0.05, Monad: 0.01, Hyperliquid: 0.01, Sui: 0.01, Aptos: 0.01, Starknet: 0.05 };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function money(n) {
    if (n === null || n === undefined) return '—';
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(2) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(n).toLocaleString('en-US');
  }
  function pct(n, d) { return n === null || n === undefined ? '—' : (n > 0 ? '+' : '') + n.toFixed(d === undefined ? 1 : d) + '%'; }
  function bySlug(slug) { for (var i = 0; i < D.rows.length; i++) if (D.rows[i][1] === slug) return D.rows[i]; return null; }

  // ---- KPI strip and integrity line
  var farmN = 0, thinN = 0, med = [];
  D.rows.forEach(function (r) { if (r[12] === 0) farmN++; else if (r[12] === 1) thinN++; med.push(r[8]); });
  med.sort(function (a, b) { return a - b; });
  var medianImplied = med.length ? med[Math.floor(med.length / 2)] : 0;
  $('kpis').innerHTML = [
    ['Protocols ranked', D.board_size],
    ['Median implied', money(medianImplied)], ['FARM verdicts', farmN],
    ['LOO improvement', '×' + D.value.loo_factor.toFixed(2)], ['Walk-forward', '×' + D.value.wf_factor.toFixed(2)],
  ].map(function (k) { return '<div class="kpi"><b>' + k[1] + '</b><span>' + k[0] + '</span></div>'; }).join('');
  var ig = D.integrity;
  $('integrity').textContent = 'Integrity — all ' + ig.total + ' protocols accounted for: ' + ig.ranked + ' ranked (' + ig.watchlist + ' watchlist + ' + ig.early + ' early) + ' + ig.live_with_mcap + ' live, with mcap + ' + ig.live_no_mcap + ' live, no mcap + ' + ig.excluded_category + ' excluded (category) + ' + ig.excluded_versioned + ' excluded (versioned) + ' + ig.excluded_wrapped + ' excluded (wrapped) = ' + ig.total + '. Snapshot ' + D.as_of + '.';

  // ---- filters
  var cats = {}, chains = {};
  D.rows.forEach(function (r) { if (r[3]) cats[r[3]] = 1; r[4].split('|').forEach(function (c) { if (c) chains[c] = 1; }); });
  Object.keys(cats).sort().forEach(function (c) { $('fCat').appendChild(new Option(c, c)); });
  Object.keys(chains).sort().forEach(function (c) { $('fChain').appendChild(new Option(c, c)); });

  var state = { q: '', cat: '', chain: '', verdict: '', sort: 0, dir: 1 };
  function readHash() {
    var h = new URLSearchParams(location.hash.slice(1));
    state.q = h.get('q') || ''; state.cat = h.get('cat') || ''; state.chain = h.get('chain') || '';
    state.verdict = h.get('verdict') || ''; state.sort = parseInt(h.get('sort') || '0', 10) || 0;
    state.dir = h.get('dir') === '-1' ? -1 : 1;
    return h.get('detail') || '';
  }
  function writeHash(detail) {
    var p = new URLSearchParams();
    if (state.q) p.set('q', state.q);
    if (state.cat) p.set('cat', state.cat);
    if (state.chain) p.set('chain', state.chain);
    if (state.verdict) p.set('verdict', state.verdict);
    if (state.sort) p.set('sort', String(state.sort));
    if (state.dir === -1) p.set('dir', '-1');
    if (detail) p.set('detail', detail);
    history.replaceState(null, '', '#' + p.toString());
  }

  function filtered() {
    var q = state.q.toLowerCase();
    var out = D.rows.filter(function (r) {
      if (q && r[2].toLowerCase().indexOf(q) === -1 && r[1].toLowerCase().indexOf(q) === -1) return false;
      if (state.cat && r[3] !== state.cat) return false;
      if (state.chain && r[4].split('|').indexOf(state.chain) === -1) return false;
      if (state.verdict !== '' && String(r[12]) !== state.verdict) return false;
      return true;
    });
    var k = state.sort, d = state.dir;
    out.sort(function (a, b) {
      var x = a[k], y = b[k];
      if (x === null) return 1; if (y === null) return -1;
      if (typeof x === 'string') return d * (x < y ? -1 : x > y ? 1 : 0);
      return d * (x - y);
    });
    return out;
  }

  function render() {
    var rows = filtered();
    $('count').textContent = rows.length + ' of ' + D.rows.length + ' protocols shown. Implied values are model estimates; the detail view shows the wider P10–P90 band.';
    $('rows').innerHTML = rows.map(function (r) {
      var ch = r[4] ? r[4].split('|') : [];
      var chTxt = ch.slice(0, 2).join(', ') + (ch.length > 2 ? ' +' + (ch.length - 2) : '');
      return '<tr><td class="num">' + r[0] + '</td>' +
        '<td><a href="#detail=' + encodeURIComponent(r[1]) + '">' + esc(r[2]) + '</a></td>' +
        '<td>' + esc(r[3] || '—') + '</td><td>' + esc(chTxt || '—') + '</td>' +
        '<td class="num">' + money(r[5]) + '</td><td class="num">' + pct(r[6]) + '</td>' +
        '<td class="num">' + (r[7] === null ? '—' : r[7] + 'd') + '</td>' +
        '<td class="num"><b>' + money(r[8]) + '</b><span class="rng">' + money(r[9]) + ' – ' + money(r[10]) + '</span></td>' +
        '<td class="num">' + Math.round(r[11] * 100) + '%</td>' +
        '<td><span class="badge ' + V[r[12]].toLowerCase() + '">' + V[r[12]] + '</span></td>' +
        '<td class="num">' + r[13].toFixed(4) + '%</td></tr>';
    }).join('');
  }

  // ---- live-token table
  $('liveRows').innerHTML = D.live.map(function (l) {
    return '<tr><td>' + esc(l[1]) + '</td><td>' + esc(l[2] || '—') + '</td><td>' + esc(l[3].split('|').slice(0, 2).join(', ')) + '</td>' +
      '<td class="num">' + money(l[4]) + '</td><td class="num">' + money(l[5]) + '</td><td class="num">' + pct(l[6]) + '</td></tr>';
  }).join('');

  // ---- controls
  $('q').addEventListener('input', function () { state.q = this.value; writeHash(currentDetail()); render(); });
  $('fCat').addEventListener('change', function () { state.cat = this.value; writeHash(currentDetail()); render(); });
  $('fChain').addEventListener('change', function () { state.chain = this.value; writeHash(currentDetail()); render(); });
  $('fVerdict').addEventListener('change', function () { state.verdict = this.value; writeHash(currentDetail()); render(); });
  document.querySelectorAll('#board th').forEach(function (th) {
    th.addEventListener('click', function () {
      var k = parseInt(th.getAttribute('data-k'), 10);
      if (state.sort === k) state.dir = -state.dir; else { state.sort = k; state.dir = k === 0 || k === 8 ? 1 : -1; }
      writeHash(currentDetail()); render();
    });
  });
  document.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $('q').focus(); } });
  window.addEventListener('hashchange', function () { var d = readHash(); syncControls(); render(); showDetail(d); });
  function currentDetail() { return new URLSearchParams(location.hash.slice(1)).get('detail') || ''; }
  function syncControls() { $('q').value = state.q; $('fCat').value = state.cat; $('fChain').value = state.chain; $('fVerdict').value = state.verdict; }

  // ---- farm plan, regenerated in-page from the row (same rules as the program)
  var L2 = { Arbitrum: 1, Base: 1, Optimism: 1, zkSync: 1, Linea: 1, Scroll: 1, Starknet: 1 };
  function farmPlan(r, capital) {
    var chains = r[4] ? r[4].split('|') : [];
    var chain = chains[0] || 'its main chain';
    var perTx = GAS[chain] === undefined ? 0.5 : GAS[chain];
    var hold = r[7] === null ? 30 : r[7] < 180 ? 60 : r[7] < 365 ? 45 : 30;
    var txs = 5 + Math.floor(hold / 7);
    var moveCost = L2[chain] ? 3 : perTx;
    var gas = (txs - 1) * perTx + moveCost, hours = 0.25 + (txs * 10) / 60 + 10 / 60, timeCost = hours * 25;
    if (capital === undefined) {
      capital = r[5] >= 5e9 ? 250 : r[5] >= 1e9 ? 150 : r[5] >= 1e8 ? 100 : 50;
      var gasFloor = Math.ceil((4 * gas) / 50) * 50;
      if (gasFloor > capital) capital = gasFloor;
    }
    var charge = capital * 0.05 * (hold / 365);
    var total = gas + timeCost + charge;
    var beRaw = (total / r[8]) * 100;
    var be = Math.round(beRaw * 10000) / 10000;
    var net = (r[8] * 0.0001 - total) / hours;
    return { chain: chain, perTx: perTx, moveCost: moveCost, capital: capital, hold: hold, gas: gas, hours: Math.round(hours * 100) / 100, timeCost: timeCost, charge: charge, total: total, be: be, net: net, verdict: beRaw < 0.002 ? 0 : beRaw < 0.02 ? 1 : 2 };
  }
  function tierVerdicts(r) {
    return [100, 500, 2000].map(function (c) { var p = farmPlan(r, c); return { v: p.verdict, be: p.be }; });
  }
  function actionFor(r, p) {
    var c = (r[3] || '').toLowerCase();
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'Supply $' + p.capital + ' of USDC to ' + r[2] + ' on ' + p.chain + ' and keep the position open.';
    if (c.indexOf('dex') >= 0 || c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0) return 'Provide $' + p.capital + ' of liquidity to ' + r[2] + '\'s main pool on ' + p.chain + ' and keep the position open.';
    if (c.indexOf('bridge') >= 0) return 'Bridge $' + p.capital + ' of USDC to ' + p.chain + ' through ' + r[2] + ' and use the bridged funds in its app.';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return 'Stake $' + p.capital + ' of the chain\'s staking asset through ' + r[2] + ' and keep the receipt.';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0) return 'Deposit $' + p.capital + ' of USDC as margin on ' + r[2] + ' and open one small hedge.';
    if (c.indexOf('prediction') >= 0) return 'Fund $' + p.capital + ' and place one market position on ' + r[2] + '.';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0) return 'Deposit $' + p.capital + ' into a ' + r[2] + ' vault on ' + p.chain + ' and keep the shares.';
    if (c.indexOf('stable') >= 0) return 'Mint or deposit $' + p.capital + ' of the stable asset through ' + r[2] + ' on ' + p.chain + '.';
    if (c.indexOf('rwa') >= 0) return 'Mint $' + p.capital + ' of the protocol\'s yield asset on ' + p.chain + ' and hold it.';
    if (c.indexOf('insurance') >= 0) return 'Buy $' + p.capital + ' of cover from ' + r[2] + ' on ' + p.chain + ' and keep the policy.';
    return 'Deposit $' + p.capital + ' of USDC into ' + r[2] + ' on ' + p.chain + ' and keep the position open.';
  }
  function secondActionFor(r, p) {
    var c = (r[3] || '').toLowerCase();
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'Borrow a small amount against the supply and repay it a week later, so the position shows both sides of the market.';
    if (c.indexOf('dex') >= 0 || c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0) return 'Swap a small amount through the pool once, so the position shows a trade as well as liquidity.';
    if (c.indexOf('bridge') >= 0) return 'Bridge a second, smaller amount a week later, so the activity is not a single transfer.';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return 'Delegate to a second validator, or restake the rewards once they accrue.';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0) return 'Close the hedge and open a second small position in the other direction.';
    if (c.indexOf('prediction') >= 0) return 'Place a second position in a different market once the first settles.';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0) return 'Move a small amount into a second vault with a different strategy.';
    if (c.indexOf('stable') >= 0) return 'Hold the stable asset for a week, then swap a small amount back and forth once.';
    if (c.indexOf('rwa') >= 0) return 'Claim the yield once it accrues and redeposit it.';
    if (c.indexOf('insurance') >= 0) return 'Top up the cover by a small amount after the first week.';
    return 'Repeat the deposit with a second, smaller amount a week later.';
  }
  function chainStepText(chain) {
    if (chain === 'Ethereum') return 'Send the funds to the fresh wallet on Ethereum and deposit from there — no bridge is needed on the chain itself.';
    if (L2[chain]) return 'Bridge the funds to ' + chain + ' through its canonical bridge and wait for the deposit to finalise before you interact.';
    if (chain === 'Solana') return 'Send the funds to the fresh wallet on Solana and keep a little SOL aside for fees.';
    if (chain === 'Sui') return 'Send the funds to the fresh wallet on Sui and keep a little SUI aside for fees.';
    if (chain === 'Aptos') return 'Send the funds to the fresh wallet on Aptos and keep a little APT aside for fees.';
    return 'Move the funds to ' + chain + ' and keep a little of its native token aside for fees.';
  }
  function farmSteps(r, p) {
    var t = tierVerdicts(r);
    return [
      ['Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.', 'under $3 of gas for the first transaction', '5 minutes'],
      [actionFor(r, p), '$' + p.capital + ' of capital and about $' + (p.perTx * 2).toFixed(2) + ' of gas on ' + p.chain, '15 minutes to set up'],
      [chainStepText(p.chain), 'about $' + p.moveCost + ' of gas for the move', '10 minutes'],
      [secondActionFor(r, p), 'about $' + p.perTx + ' of gas', '10 minutes'],
      ['Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote.', 'about $' + p.perTx + ' of gas a week', '10 minutes a week'],
      ['Hold the position for at least ' + p.hold + ' days so the activity is counted in more than one snapshot.', 'the $' + p.capital + ' stays in the position', p.hold + ' days'],
      ['Open the protocol\'s points or rewards dashboard each week and confirm the balance moves; if a week shows nothing, repeat the qualifying action before the next snapshot.', 'no fee to check', '5 minutes a week'],
      ['Only interact through the protocol\'s own site and its published links; never follow an airdrop link from a DM or a search ad, and verify the contract address on the chain explorer first.', 'no fee', '5 minutes'],
      ['The plan costs about $' + p.total.toFixed(2) + ' all in and breaks even if your airdrop share reaches ' + p.be.toFixed(4) + '% of the implied value: verdict ' + V[p.verdict] + '.', 'about $' + p.total.toFixed(2) + ' in gas, time and capital charge', p.hours + ' hours of your time'],
      ['Deposit tiers: $100 ' + V[t[0].v] + ' (' + t[0].be.toFixed(4) + '%), $500 ' + V[t[1].v] + ' (' + t[1].be.toFixed(4) + '%), $2,000 ' + V[t[2].v] + ' (' + t[2].be.toFixed(4) + '%) — size to the tier that stays FARM.', 'the same plan, sized differently', 'the same hold as the plan'],
    ];
  }

  // ---- protocol detail
  function showDetail(slug) {
    var el = $('detail');
    var r = slug ? bySlug(slug) : null;
    if (!r) { el.hidden = true; el.innerHTML = ''; return; }
    var p = farmPlan(r);
    var fdv = r[8] / (r[11] * D.own_token_share);
    var w = r[15] === undefined ? 1 : r[15];
    var lo10 = Math.max(1, Math.round(r[8] * Math.exp(D.value.q10 * w)));
    var hi10 = Math.max(1, Math.round(r[8] * Math.exp(D.value.q90 * w)));
    el.hidden = false;
    el.innerHTML = '<p><a href="#">← Back to the board</a></p><h2>#' + r[0] + ' ' + esc(r[2]) + '</h2>' +
      '<p>' + esc(r[3] || 'Uncategorized') + ' · ' + esc(r[4] || '—') + ' · TVL ' + money(r[5]) + ' · 7d ' + pct(r[6]) + ' · age ' + (r[7] === null ? 'unknown' : r[7] + ' days') + '</p>' +
      '<div class="grid">' +
      '<div class="cell"><b>' + money(r[8]) + '</b><span>Implied value</span></div>' +
      '<div class="cell"><b>' + money(r[9]) + ' – ' + money(r[10]) + '</b><span>P25–P75 range</span></div>' +
      '<div class="cell"><b>' + money(lo10) + ' – ' + money(hi10) + '</b><span>P10–P90 range</span></div>' +
      '<div class="cell"><b>' + money(fdv) + '</b><span>Peer-implied FDV</span></div>' +
      '<div class="cell"><b>' + Math.round(r[11] * 100) + '%</b><span>Launch odds</span></div>' +
      '<div class="cell"><b><span class="badge ' + V[p.verdict].toLowerCase() + '">' + V[p.verdict] + '</span></b><span>Farm verdict</span></div>' +
      '</div>' +
      '<p>Implied value = peer-implied FDV × launch odds × own-token share (' + D.own_token_share + '). The range is the value fit\'s split-conformal band: the middle half of launched peers landed within ×' + Math.exp(D.value.q25).toFixed(2) + ' to ×' + Math.exp(D.value.q75).toFixed(2) + ' of the fit.' + (w > 1 ? ' This row\'s bands are widened ×' + w.toFixed(2) + ' because fewer than 20 peers sit within ±0.5 log TVL of it.' : '') + '</p>' +
      '<h3>Farm plan</h3><p>Capital $' + p.capital + ' · hold ' + p.hold + ' days · gas about $' + p.gas.toFixed(2) + ' · time ' + p.hours + ' hours at $25/h ($' + p.timeCost.toFixed(2) + ') · capital charge $' + p.charge.toFixed(2) + ' · total about $' + p.total.toFixed(2) + '. Break-even ' + p.be.toFixed(4) + '%. Net $/hour at 0.01% share: $' + p.net.toFixed(2) + '.</p>' +
      '<p>Try a share: <input id="shareIn" type="number" min="0" step="0.001" value="0.01" style="width:70px"> % of the implied value → net <b id="shareOut"></b>.</p>' +
      '<ol>' + farmSteps(r, p).map(function (s) { return '<li>' + esc(s[0]) + '<small>Cost: ' + esc(s[1]) + '. Time: ' + esc(s[2]) + '.</small></li>'; }).join('') + '</ol>' +
      '<p><a href="#">← Back to the board</a></p>';
    var si = $('shareIn');
    if (si) { var upd = function () { var s = parseFloat(si.value) || 0; $('shareOut').textContent = '$' + (r[8] * s / 100 - p.total).toFixed(2); }; si.addEventListener('input', upd); upd(); }
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ---- methods
  var v = D.value;
  $('methodBody').innerHTML =
    '<p><b>What this board is.</b> 198 pre-token protocols ranked by the implied value of a token they have not launched yet. Two fits, both held out against a flat baseline: the value fit (leave-one-out ×1.16, walk-forward ×1.20) and the launch-odds fit. The intervals are split-conformal (coverage below).</p>' +
    '<p><b>Value.</b> log(market cap) = ' + v.intercept.toFixed(3) + ' + ' + v.slope.toFixed(3) + ' × log(TVL), an LAD median regression fitted on ' + v.peers + ' launched peers (market cap above zero, no exchange, bridge or liquid-staking category). LAD is the least-absolute-deviations line. R² ' + v.r2.toFixed(3) + ': TVL explains only about a tenth of log market cap, so the intervals are wide. The slope is below one: the market-cap/TVL ratio falls with size (quartile medians 0.94, 0.34, 0.25, 0.07).</p>' +
    '<p><b>Validation.</b> Two held-out tests against a flat-median market-cap/TVL baseline. Leave-one-out: MAE ' + v.loo_mae.toFixed(3) + ' in log space against a baseline ' + v.base_loo_mae.toFixed(3) + ' — ×' + v.loo_factor.toFixed(2) + '. Walk-forward (oldest 70% by listing date, newest 30% tested): MAE ' + v.wf_mae.toFixed(3) + ' against a baseline ' + v.base_wf_mae.toFixed(3) + ' — ×' + v.wf_factor.toFixed(2) + '. A term stays in the model only if it beats the kept model on both tests. Two more checks agree: 5-fold CV MAE 1.520 vs a 1.743 baseline (×1.15), repeated 80/20 splits MAE 1.436.</p>' +
    '<p><b>Launch odds.</b> A current-status survival fit on all ' + D.integrity.total + ' protocols: the launch hazard declines with age, h(a) = ' + D.odds.h0_per_day + ' × exp(−a / ' + D.odds.tau_days + ') per day, times a category and a chain-group multiplier, both fitted by maximum likelihood (nll 388.3; 396.1 category-only, 429.6 neither). Category: Lending ×2.16, Basis Trading ×2.03, Dexes ×1.60, Yield ×1.44, Risk Curators ×0.35; smaller categories take ×1.00. Chain group: L2 ×1.49, Ethereum ×1.29, Solana ×0.95, other chains ×0.80. For the average category and chain, the odds are about 79% at 45 days, 69% at a year, 35% at 1,500 days. Calibration: mean predicted 0.50 vs actual 0.51; largest residual Dexes (0.55 vs 0.68). TVL and 7-day growth add nothing and were left out — growth even points the wrong way. Missing listing dates take 365 days.</p>' +
    '<p><b>Implied value.</b> Peer-implied FDV × launch odds × own-token share (' + D.own_token_share + ', a documented assumption: the community and public allocation at launch). Intervals are split-conformal quantiles of the absolute leave-one-out residuals at the (1 + 1/n) level: P25 ' + v.q25.toFixed(3) + ', P75 ' + v.q75.toFixed(3) + ', P10 ' + v.q10.toFixed(3) + ', P90 ' + v.q90.toFixed(3) + '. Bands widen up to 1.5× where fewer than 20 peers sit within ±0.5 log TVL of the row. A split-half check covered 50% of held-out peers in the P25–P75 band and 82% in the widened P10–P90 band (80% nominal).</p>' +
    '<p><b>Farm economics (stated assumptions).</b> Gas per transaction by chain (Ethereum $3, most L2s $0.05, Solana $0.01, BSC $0.10, Tron $0.50, others $0.50); an L2 bridge deposit costs $3 of Ethereum gas; time at $25 an hour (15 minutes, 10 per transaction, 10 to claim); transactions run 9 to 13 with the hold; capital is the TVL tier, or enough that gas stays under a quarter of it; capital charged 5% a year; break-even share = total cost ÷ implied value; verdicts FARM below 0.002%, THIN below 0.02%, otherwise SKIP; net $/hour assumes a 0.01% farmer share. Each plan also shows the verdict at $100, $500 and $2,000 of capital.</p>' +
    '<p><b>Terms tried and rejected</b> (each failed to beat the kept model on both held-out tests; factors are against the flat baseline; the table shows each family\'s best variant):</p>' +
    '<table><thead><tr><th>Term</th><th>LOO factor</th><th>Walk-forward factor</th></tr></thead><tbody>' +
    D.rejected.map(function (t) { return '<tr><td>' + esc(t[0]) + '</td><td class="num">×' + t[1].toFixed(2) + '</td><td class="num">×' + t[2].toFixed(2) + '</td></tr>'; }).join('') +
    '</tbody></table>' +
    '<p><b>Coverage.</b> The board ranks every rankable pre-token protocol: the whole watchlist (the floor, never a ceiling) plus every other rankable protocol below the floor. Excluded: exchanges, bridges, liquid staking and restaking, wrapped and staked products, and versioned pools (a name ending in a release). No name is ever special-cased.</p>';

  // ---- self-check
  function check(name, ok) { return '<li><span class="' + (ok ? 'pass' : 'fail') + '">' + (ok ? 'PASS' : 'FAIL') + '</span> ' + esc(name) + '</li>'; }
  var checks = [];
  checks.push(check('Board covers the whole watchlist: ' + D.board_size + ' rows for a watchlist of ' + D.watchlist_size, D.board_size >= D.watchlist_size && D.rows.length === D.board_size));
  var ranksOk = D.rows.every(function (r, i) { return r[0] === i + 1; });
  checks.push(check('Ranks run 1..' + D.rows.length + ' with no gaps', ranksOk));
  var orderOk = true;
  for (var i = 1; i < D.rows.length; i++) if (D.rows[i][8] > D.rows[i - 1][8]) orderOk = false;
  checks.push(check('Implied values do not rise down the ranks', orderOk));
  checks.push(check('Every row\'s P25–P75 range contains its implied value', D.rows.every(function (r) { return r[9] <= r[8] && r[8] <= r[10]; })));
  checks.push(check('Every row\'s launch odds are between 0 and 1', D.rows.every(function (r) { return r[11] > 0 && r[11] < 1; })));
  checks.push(check('Every row\'s verdict matches its break-even share', D.rows.every(function (r) { var p = farmPlan(r); return p.verdict === r[12] && Math.abs(p.be - r[13]) < 0.0001; })));
  var igSum = ig.ranked + ig.live_with_mcap + ig.live_no_mcap + ig.excluded_category + ig.excluded_versioned + ig.excluded_wrapped;
  checks.push(check('Integrity: ' + igSum + ' of ' + ig.total + ' protocols accounted for', igSum === ig.total));
  checks.push(check('Model beats the flat baseline on both held-out tests (×' + v.loo_factor.toFixed(2) + ' LOO, ×' + v.wf_factor.toFixed(2) + ' walk-forward)', v.loo_factor > 1 && v.wf_factor > 1));
  $('checkList').innerHTML = checks.join('');

  // ---- exports
  function download(name, text, type) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type }));
    a.download = name; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }
  function csvCell(x) { var s = String(x === null || x === undefined ? '' : x); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  $('csvBtn').addEventListener('click', function () {
    var head = ['rank', 'slug', 'name', 'category', 'chains', 'tvl_usd', 'change_7d', 'age_days', 'implied_value_usd', 'implied_lo_usd', 'implied_hi_usd', 'launch_odds', 'farm_verdict', 'break_even_pct', 'net_usd_per_hour'];
    var lines = [head.join(',')].concat(filtered().map(function (r) {
      return [r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8], r[9], r[10], r[11], V[r[12]], r[13], r[14]].map(csvCell).join(',');
    }));
    download('token-radar-board.csv', lines.join('\n') + '\n', 'text/csv');
  });
  $('jsonBtn').addEventListener('click', function () {
    var out = filtered().map(function (r) {
      return { rank: r[0], slug: r[1], name: r[2], category: r[3], chains: r[4].split('|'), tvl_usd: r[5], change_7d: r[6], age_days: r[7], implied_value_usd: r[8], implied_lo_usd: r[9], implied_hi_usd: r[10], launch_odds: r[11], farm_verdict: V[r[12]], break_even_pct: r[13], net_usd_per_hour: r[14] };
    });
    download('token-radar-board.json', JSON.stringify(out, null, 2) + '\n', 'application/json');
  });
  $('copyBtn').addEventListener('click', function () {
    var btn = this;
    function done() { btn.textContent = 'Link copied'; setTimeout(function () { btn.textContent = 'Copy link'; }, 1500); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(location.href).then(done, done);
    else done();
  });

  // ---- init
  var detail0 = readHash();
  syncControls();
  render();
  showDetail(detail0);
})();

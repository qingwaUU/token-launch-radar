// Token Launch Radar v8 frontend — deterministic rendering from window.RADAR (../data.js).
// Compact row tuple:
// [0:rank, 1:slug, 2:name, 3:cat, 4:chains, 5:tvl, 6:projTvl, 7:chg7d, 8:age,
//  9:implied, 10:odds, 11:fdv, 12:widen, 13:verdict, 14:bePct, 15:netPerH,
//  16:cap, 17:hold, 18:gas, 19:hours, 20:totalCost]
(function () {
  'use strict';
  var D = window.RADAR;
  if (!D) { document.getElementById('count').textContent = 'No data loaded.'; return; }
  var V = ['FARM', 'THIN', 'SKIP'];
  var GAS = { Ethereum: 3, Arbitrum: 0.05, Base: 0.05, Optimism: 0.05, Solana: 0.01, Binance: 0.1, Avalanche: 0.1, Tron: 0.5, Polygon: 0.05, zkSync: 0.05, Linea: 0.05, Scroll: 0.05, Berachain: 0.05, Monad: 0.01, Hyperliquid: 0.01, Sui: 0.01, Aptos: 0.01, Starknet: 0.05 };
  var L2 = { Arbitrum: 1, Base: 1, Optimism: 1, zkSync: 1, Linea: 1, Scroll: 1, Starknet: 1 };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function money(n) {
    if (n === null || n === undefined) return '—';
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(2) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(n).toLocaleString('en-US');
  }
  function pct(n, d) {
    if (n === null || n === undefined) return '—';
    return (n > 0 ? '+' : '') + n.toFixed(d === undefined ? 1 : d) + '%';
  }
  function band(r, qLo, qHi) {
    var w = r[12] || 1;
    var lo = Math.max(1, Math.round(r[9] * Math.exp(qLo * w)));
    var hi = Math.max(lo, Math.round(r[9] * Math.exp(qHi * w)));
    return [lo, hi];
  }
  function bySlug(slug) {
    for (var i = 0; i < D.rows.length; i++) if (D.rows[i][1] === slug) return D.rows[i];
    return null;
  }

  // ---- Header KPIs & Summaries
  $('metaPill').textContent = 'Snapshot ' + D.as_of + ' · ' + D.model_version;
  var farmN = 0, med = [];
  D.rows.forEach(function (r) { if (r[13] === 0) farmN++; med.push(r[9]); });
  med.sort(function (a, b) { return a - b; });
  var medianImp = med.length ? med[Math.floor(med.length / 2)] : 0;

  $('kpis').innerHTML = [
    ['Pre-Token Ranked', D.board_size],
    ['Median Implied', money(medianImp)],
    ['FARM Opportunities', farmN],
    ['LOO Improvement', '×' + D.value.loo_factor.toFixed(2)],
    ['Walk-Forward', '×' + D.value.wf_factor.toFixed(2)],
    ['Odds Brier', D.odds.brier_model.toFixed(3) + ' / ' + D.odds.brier_base.toFixed(2)],
  ].map(function (k) { return '<div class="kpi"><b>' + k[1] + '</b><span>' + k[0] + '</span></div>'; }).join('');

  var ig = D.integrity;
  var top5 = D.rows.slice(0, 5);
  var top5Sum = top5.reduce(function (s, r) { return s + r[9]; }, 0);
  $('summaryBar').innerHTML =
    '<b>758-Protocol Audit:</b> ' + ig.ranked + ' ranked (' + ig.watchlist + ' watchlist + ' + ig.early + ' early) + ' +
    ig.live_with_mcap + ' live w/ mcap + ' + ig.live_no_mcap + ' live no mcap + ' +
    (ig.excluded_category + ig.excluded_versioned + ig.excluded_wrapped) + ' excluded = ' + ig.total + '. ' +
    '<b>Top 5 (' + money(top5Sum) + '):</b> ' + top5.map(function (r) { return esc(r[2]) + ' ' + money(r[9]); }).join(' · ') + '.';

  var picks = D.rows.filter(function (r) { return r[13] === 0; }).sort(function (a, b) { return b[15] - a[15]; }).slice(0, 3);
  $('picksBar').innerHTML = '<b>Start Here (Best Net $/h):</b> ' + picks.map(function (r) {
    return '<a href="#detail=' + encodeURIComponent(r[1]) + '">#' + r[0] + ' ' + esc(r[2]) + '</a> ($' + r[15].toFixed(0) + '/h · ' + Math.round(r[10] * 100) + '% odds)';
  }).join(' &nbsp;·&nbsp; ') + ' — at 0.01% assumed farmer share.';

  // ---- SVG 1: Peer Valuation Scatter + Theil-Sen Fit
  function renderScatter() {
    var v = D.value;
    $('fitSub').textContent = 'n=' + v.peers + ' peers · slope ' + v.slope.toFixed(3) + ' · smearing ×' + v.smearing.toFixed(2);
    var W = 580, H = 185, PL = 46, PR = 14, PT = 12, PB = 26;
    var xs = D.peers.map(function (p) { return Math.log(p[1]); });
    var ys = D.peers.map(function (p) { return Math.log(p[2]); });
    var minX = Math.min.apply(null, xs) - 0.3, maxX = Math.max.apply(null, xs) + 0.3;
    var minY = Math.min.apply(null, ys) - 0.4, maxY = Math.max.apply(null, ys) + 0.4;
    function sx(x) { return PL + ((x - minX) / (maxX - minX)) * (W - PL - PR); }
    function sy(y) { return H - PB - ((y - minY) / (maxY - minY)) * (H - PT - PB); }

    var y1 = v.intercept + v.slope * minX, y2 = v.intercept + v.slope * maxX;
    var bandPts = sx(minX) + ',' + sy(y1 + v.q75) + ' ' + sx(maxX) + ',' + sy(y2 + v.q75) + ' ' + sx(maxX) + ',' + sy(y2 + v.q25) + ' ' + sx(minX) + ',' + sy(y1 + v.q25);
    var dots = D.peers.map(function (p) {
      return '<circle cx="' + sx(Math.log(p[1])).toFixed(1) + '" cy="' + sy(Math.log(p[2])).toFixed(1) + '" r="2.8" fill="#1d4ed8" fill-opacity="0.55"><title>' + esc(p[0]) + '</title></circle>';
    }).join('');
    var xTicks = [1e7, 1e8, 1e9, 1e10].map(function (val) {
      var lx = Math.log(val);
      if (lx < minX || lx > maxX) return '';
      var px = sx(lx).toFixed(1);
      return '<line x1="' + px + '" y1="' + PT + '" x2="' + px + '" y2="' + (H - PB) + '" stroke="#f1f5f9"/><text x="' + px + '" y="' + (H - 8) + '" text-anchor="middle" font-size="10" fill="#64748b">' + money(val) + '</text>';
    }).join('');
    var yTicks = [1e6, 1e7, 1e8, 1e9].map(function (val) {
      var ly = Math.log(val);
      if (ly < minY || ly > maxY) return '';
      var py = sy(ly).toFixed(1);
      return '<line x1="' + PL + '" y1="' + py + '" x2="' + (W - PR) + '" y2="' + py + '" stroke="#f1f5f9"/><text x="' + (PL - 6) + '" y="' + (parseFloat(py) + 3) + '" text-anchor="end" font-size="10" fill="#64748b">' + money(val) + '</text>';
    }).join('');

    $('scatterSvg').innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="185">' +
      xTicks + yTicks +
      '<polygon points="' + bandPts + '" fill="#dbeafe" fill-opacity="0.6"/>' +
      dots +
      '<line x1="' + sx(minX).toFixed(1) + '" y1="' + sy(y1).toFixed(1) + '" x2="' + sx(maxX).toFixed(1) + '" y2="' + sy(y2).toFixed(1) + '" stroke="#1d4ed8" stroke-width="2"/>' +
      '<text x="' + (W - PR) + '" y="' + (PT + 11) + '" text-anchor="end" font-size="10" fill="#1e3a8a">Theil-Sen fit &amp; P25–P75 conformal band</text>' +
      '</svg>';
  }

  // ---- SVG 2: Conditional Survival Odds Curves
  function renderSurvival() {
    var o = D.odds;
    $('oddsSub').textContent = 'h0=' + o.h0_per_day + '/d · tau=' + o.tau_days + 'd · EB kappa=' + o.kappa;
    var W = 580, H = 185, PL = 40, PR = 14, PT = 12, PB = 26;
    function sx(a) { return PL + (a / 1500) * (W - PL - PR); }
    function sy(p) { return H - PB - p * (H - PT - PB); }
    function curve(mult, color, label, ly) {
      var pts = [];
      for (var a = 0; a <= 1500; a += 50) {
        var rem = mult * o.h0_per_day * o.tau_days * Math.exp(-a / o.tau_days);
        var p = 1 - Math.exp(-rem);
        pts.push(sx(a).toFixed(1) + ',' + sy(p).toFixed(1));
      }
      return '<polyline fill="none" stroke="' + color + '" stroke-width="2" points="' + pts.join(' ') + '"/>' +
        '<text x="' + (W - PR - 4) + '" y="' + ly + '" text-anchor="end" font-size="10" fill="' + color + '">' + label + '</text>';
    }
    var yGrid = [0, 0.25, 0.5, 0.75, 1.0].map(function (p) {
      var py = sy(p).toFixed(1);
      return '<line x1="' + PL + '" y1="' + py + '" x2="' + (W - PR) + '" y2="' + py + '" stroke="#f1f5f9"/><text x="' + (PL - 6) + '" y="' + (parseFloat(py) + 3) + '" text-anchor="end" font-size="10" fill="#64748b">' + Math.round(p * 100) + '%</text>';
    }).join('');
    var xGrid = [0, 365, 730, 1095, 1460].map(function (a) {
      var px = sx(a).toFixed(1);
      return '<text x="' + px + '" y="' + (H - 8) + '" text-anchor="middle" font-size="10" fill="#64748b">' + a + 'd</text>';
    }).join('');
    var mDex = o.cat.Dexs || 1.5;
    var mRc = o.cat['Risk Curators'] || 0.33;
    $('survivalSvg').innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="185">' +
      yGrid + xGrid +
      curve(mDex, '#047857', 'Dexs (×' + mDex.toFixed(2) + ')', PT + 12) +
      curve(1.0, '#1d4ed8', 'Baseline (×1.00)', PT + 25) +
      curve(mRc, '#b45309', 'Risk Curators (×' + mRc.toFixed(2) + ')', PT + 38) +
      '</svg>';
  }

  renderScatter();
  renderSurvival();

  // ---- Filters & Sorting
  var cats = {}, chains = {};
  D.rows.forEach(function (r) {
    if (r[3]) cats[r[3]] = 1;
    r[4].split('|').forEach(function (c) { if (c) chains[c] = 1; });
  });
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
  function currentDetail() { return new URLSearchParams(location.hash.slice(1)).get('detail') || ''; }
  function syncControls() { $('q').value = state.q; $('fCat').value = state.cat; $('fChain').value = state.chain; $('fVerdict').value = state.verdict; }

  function filtered() {
    var q = state.q.toLowerCase();
    var out = D.rows.filter(function (r) {
      if (q && r[2].toLowerCase().indexOf(q) === -1 && r[1].toLowerCase().indexOf(q) === -1) return false;
      if (state.cat && r[3] !== state.cat) return false;
      if (state.chain && r[4].split('|').indexOf(state.chain) === -1) return false;
      if (state.verdict !== '' && String(r[13]) !== state.verdict) return false;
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
    $('count').textContent = rows.length + ' of ' + D.rows.length + ' pre-token protocols shown (sorted by ' + (state.sort === 0 ? 'implied value rank' : 'column ' + state.sort) + ').';
    $('rows').innerHTML = rows.map(function (r) {
      var ch = r[4] ? r[4].split('|') : [];
      var chTxt = ch.slice(0, 2).join(', ') + (ch.length > 2 ? ' +' + (ch.length - 2) : '');
      var rg = band(r, D.value.q25, D.value.q75);
      var chgCls = r[7] === null ? '' : r[7] >= 0 ? 'pos' : 'neg';
      var oddsPct = Math.round(r[10] * 100);
      return '<tr>' +
        '<td class="num">' + r[0] + '</td>' +
        '<td><a href="#detail=' + encodeURIComponent(r[1]) + '">' + esc(r[2]) + '</a></td>' +
        '<td>' + esc(r[3] || '—') + '</td>' +
        '<td>' + esc(chTxt || '—') + '</td>' +
        '<td class="num">' + money(r[5]) + '</td>' +
        '<td class="num ' + chgCls + '">' + pct(r[7]) + '</td>' +
        '<td class="num">' + (r[8] === null ? '—' : r[8] + 'd') + '</td>' +
        '<td class="num"><b>' + money(r[9]) + '</b><span class="rng">' + money(rg[0]) + ' – ' + money(rg[1]) + '</span></td>' +
        '<td class="num">' + money(r[11]) + '</td>' +
        '<td class="num">' + oddsPct + '%<span class="odds-bar"><i style="width:' + oddsPct + '%"></i></span></td>' +
        '<td><span class="badge ' + V[r[13]].toLowerCase() + '">' + V[r[13]] + '</span></td>' +
        '<td class="num">' + r[14].toFixed(4) + '%</td>' +
        '<td class="num">$' + r[15].toFixed(0) + '</td>' +
        '</tr>';
    }).join('');
  }

  // ---- Farm steps generator for Detail View (mirrors lib/model.ts)
  function detailSteps(r, cap) {
    var chains = r[4] ? r[4].split('|') : [];
    var chain = chains[0] || 'its main chain';
    var perTx = GAS[chain] === undefined ? 0.5 : GAS[chain];
    var hold = r[17];
    var txs = 5 + Math.floor(hold / 7);
    var moveCost = L2[chain] ? 3 : perTx;
    var gas = (txs - 1) * perTx + moveCost;
    var hrs = 0.25 + (txs * 10) / 60 + 10 / 60;
    var capCharge = cap * 0.05 * (hold / 365);
    var total = gas + hrs * 25 + capCharge;
    var be = (total / r[9]) * 100;
    // Mirrors lib/model.ts VERDICT_FARM_BELOW (v8: 0.004) / VERDICT_THIN_BELOW (0.02):
    // the detail drawer's verdict must match the board's verdict for the same row.
    var verd = be < 0.004 ? 'FARM' : be < 0.02 ? 'THIN' : 'SKIP';
    var c = (r[3] || '').toLowerCase();
    var act = c.indexOf('dex') >= 0 ? 'Provide $' + cap + ' liquidity to ' + r[2] + '\'s main pool on ' + chain + '.' :
      c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 ? 'Supply $' + cap + ' USDC to ' + r[2] + ' on ' + chain + '.' :
      c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0 ? 'Deposit $' + cap + ' into a flagship ' + r[2] + ' vault on ' + chain + '.' :
      'Deploy $' + cap + ' into ' + r[2] + ' on ' + chain + ' and hold active position.';
    return {
      total: total, be: be, verd: verd, gas: gas, capCharge: capCharge,
      steps: [
        ['Use an isolated farming wallet funded only for this protocol.', 'under $3 transfer gas · 5 min'],
        [(L2[chain] ? 'Bridge funds to ' + chain + ' via canonical bridge.' : 'Fund wallet on ' + chain + ' with native gas.'), '~$' + moveCost.toFixed(2) + ' gas · 10 min'],
        [act, '$' + cap + ' capital + ~$' + (perTx * 2).toFixed(2) + ' gas · 15 min'],
        ['Execute a second distinct qualifying action after 7 days (swap, repay, or second vault).', '~$' + perTx.toFixed(2) + ' gas · 10 min'],
        ['Perform 1 weekly qualifying interaction across the ' + hold + '-day hold window.', '~$' + perTx.toFixed(2) + '/wk · 10 min/wk'],
        ['Hold ' + hold + ' days for multi-epoch snapshots; track points on official app only.', '$' + cap + ' deployed ($' + capCharge.toFixed(2) + ' opp. cost) · ' + hold + ' days'],
        ['Summary: $' + total.toFixed(2) + ' all-in cost → ' + be.toFixed(4) + '% break-even (' + verd + ').', '$' + total.toFixed(2) + ' total · ' + hrs.toFixed(1) + 'h active'],
      ],
    };
  }

  function showDetail(slug) {
    var el = $('detail');
    var r = slug ? bySlug(slug) : null;
    if (!r) { el.hidden = true; el.innerHTML = ''; return; }
    var rg50 = band(r, D.value.q25, D.value.q75);
    var rg80 = band(r, D.value.q10, D.value.q90);
    var lt = Math.log(r[6]);
    var medFdv = Math.exp(D.value.intercept + D.value.slope * lt);
    var plan0 = detailSteps(r, r[16]);

    el.hidden = false;
    el.innerHTML =
      '<div class="detail-top"><h2>#' + r[0] + ' ' + esc(r[2]) + '</h2><a href="#">✕ Close detail</a></div>' +
      '<p class="detail-meta">' + esc(r[3] || 'Uncategorized') + ' · Chains: ' + esc(r[4] || '—') + ' · Current TVL ' + money(r[5]) + ' · 7d ' + pct(r[7]) + ' · Age ' + (r[8] === null ? 'unknown' : r[8] + ' days') + '</p>' +
      '<div class="detail-kpis">' +
        '<div class="dcell"><b>' + money(r[9]) + '</b><span>Implied Value</span></div>' +
        '<div class="dcell"><b>' + money(rg50[0]) + ' – ' + money(rg50[1]) + '</b><span>P25–P75 Range</span></div>' +
        '<div class="dcell"><b>' + money(rg80[0]) + ' – ' + money(rg80[1]) + '</b><span>P10–P90 Range</span></div>' +
        '<div class="dcell"><b>' + money(r[11]) + '</b><span>If It Launches (FDV)</span></div>' +
        '<div class="dcell"><b>' + Math.round(r[10] * 100) + '%</b><span>Conditional Odds</span></div>' +
        '<div class="dcell"><b><span class="badge ' + V[r[13]].toLowerCase() + '">' + V[r[13]] + '</span> (' + r[14].toFixed(4) + '%)</b><span>Farm Verdict</span></div>' +
      '</div>' +
      '<div class="detail-cols">' +
        '<div>' +
          '<h3>Value Build-Up (TVL + 7d Growth + Age)</h3>' +
          '<table>' +
            '<tr><td>Current TVL</td><td class="num">' + money(r[5]) + '</td></tr>' +
            '<tr><td>Age-damped 7d TVL projection (' + pct(r[7]) + ')</td><td class="num">' + money(r[6]) + '</td></tr>' +
            '<tr><td>Theil-Sen median FDV (a=' + D.value.intercept.toFixed(2) + ', b=' + D.value.slope.toFixed(3) + ')</td><td class="num">' + money(medFdv) + '</td></tr>' +
            '<tr><td>× Winsorized Duan smearing (×' + D.value.smearing.toFixed(2) + ')</td><td class="num">' + money(r[11]) + '</td></tr>' +
            '<tr><td>× Conditional launch odds (' + Math.round(r[10] * 100) + '%)</td><td class="num">' + money(r[11] * r[10]) + '</td></tr>' +
            '<tr><td><b>× Own-token share (' + D.own_token_share + ')</b></td><td class="num"><b>' + money(r[9]) + '</b></td></tr>' +
          '</table>' +
          '<h3>Nearest Live Peers</h3>' +
          '<table><thead><tr><th>Peer</th><th class="num">TVL</th><th class="num">MCap</th></tr></thead><tbody>' +
            D.peers.slice().sort(function (a, b) { return Math.abs(Math.log(a[1]) - Math.log(r[5])) - Math.abs(Math.log(b[1]) - Math.log(r[5])); }).slice(0, 3)
              .map(function (p) { return '<tr><td>' + esc(p[0]) + '</td><td class="num">' + money(p[1]) + '</td><td class="num">' + money(p[2]) + '</td></tr>'; }).join('') +
          '</tbody></table>' +
        '</div>' +
        '<div>' +
          '<h3>Concrete Farm Plan ($' + r[16] + ' · ' + r[17] + 'd Hold · $' + r[20].toFixed(2) + ' Cost)</h3>' +
          '<div class="sandbox-row">' +
            '<span>Simulator: Capital $ <input id="capIn" type="number" min="50" step="50" value="' + r[16] + '"></span>' +
            '<span>Share % <input id="shareIn" type="number" min="0" step="0.001" value="0.01"></span>' +
            '<span id="simOut"></span>' +
          '</div>' +
          '<ol id="stepOl">' + plan0.steps.map(function (s) { return '<li>' + esc(s[0]) + '<small>' + esc(s[1]) + '</small></li>'; }).join('') + '</ol>' +
        '</div>' +
      '</div>';

    function updateSim() {
      var cap = Math.max(50, parseFloat($('capIn').value) || r[16]);
      var sh = Math.max(0, parseFloat($('shareIn').value) || 0);
      var p = detailSteps(r, cap);
      var net = (r[9] * sh) / 100 - p.total;
      $('simOut').innerHTML = '→ Net <b>$' + net.toFixed(0) + '</b> · Break-even <b>' + p.be.toFixed(4) + '%</b> (' + p.verd + ')';
    }
    $('capIn').addEventListener('input', updateSim);
    $('shareIn').addEventListener('input', updateSim);
    updateSim();
  }

  // ---- Evidence, Live Peers, Methodology
  var v = D.value;
  $('evidenceBody').innerHTML = '<table>' +
    '<tr><td>Leave-One-Out MAE (log space)</td><td class="num">' + v.loo_mae.toFixed(3) + ' vs ' + v.base_loo_mae.toFixed(3) + ' (×' + v.loo_factor.toFixed(2) + ')</td></tr>' +
    '<tr><td>Walk-Forward MAE (70/30 by date)</td><td class="num">' + v.wf_mae.toFixed(3) + ' vs ' + v.base_wf_mae.toFixed(3) + ' (×' + v.wf_factor.toFixed(2) + ')</td></tr>' +
    '<tr><td>Survival Odds Brier Score</td><td class="num">' + D.odds.brier_model.toFixed(3) + ' vs ' + D.odds.brier_base.toFixed(3) + ' base</td></tr>' +
    '<tr><td>Conformal P25–P75 Coverage</td><td class="num">' + Math.round(v.cov50 * 100) + '% (50% target)</td></tr>' +
    '<tr><td>Conformal P10–P90 Coverage</td><td class="num">' + Math.round(v.cov80 * 100) + '% (80% target)</td></tr>' +
    '</table>';

  $('liveRows').innerHTML = D.live.slice(0, 8).map(function (l) {
    return '<tr><td>' + esc(l[1]) + '</td><td>' + esc(l[2] || '—') + '</td><td class="num">' + money(l[4]) + '</td><td class="num">' + money(l[5]) + '</td><td class="num">' + pct(l[6]) + '</td></tr>';
  }).join('');

  $('methodBody').innerHTML =
    '<p><b>1. Valuation (TVL + 7d Growth + Age):</b> Each protocol\'s TVL is projected to expected launch using winsorized 7-day growth (clamped −30%..+60%) weighted by an age-damped remaining horizon 0.6×(0.5 + 0.5·exp(−age/1095)). A Theil-Sen median regression fitted at runtime on ' + v.peers + ' launched peers estimates log(market cap), converted to expected dollar FDV via P20–P80 winsorized Duan smearing (×' + v.smearing.toFixed(2) + '). Implied value = Expected FDV × Conditional Launch Odds × 0.65.</p>' +
    '<p><b>2. Conditional Launch Odds:</b> Fitted at runtime across all ' + D.odds.fitted_on + ' protocols via maximum-likelihood current-status survival h(a) = ' + D.odds.h0_per_day + '·exp(−a/' + D.odds.tau_days + ') with Gamma(' + D.odds.kappa + ',' + D.odds.kappa + ') Empirical Bayes category shrinkage (no manual overrides). Board odds equal P(future launch | pre-token at age a).</p>' +
    '<p><b>3. Farm Economics:</b> Chain-specific gas (Ethereum $3, L2s $0.05 + $3 bridge, Solana/Monad/Sui $0.01), farmer time at $25/h, and 5%/yr capital opportunity cost determine break-even share (FARM &lt;0.004%, THIN &lt;0.02%, else SKIP).</p>';

  // ---- Events & Exports
  $('q').addEventListener('input', function () { state.q = this.value; writeHash(currentDetail()); render(); });
  $('fCat').addEventListener('change', function () { state.cat = this.value; writeHash(currentDetail()); render(); });
  $('fChain').addEventListener('change', function () { state.chain = this.value; writeHash(currentDetail()); render(); });
  $('fVerdict').addEventListener('change', function () { state.verdict = this.value; writeHash(currentDetail()); render(); });
  document.querySelectorAll('#board th').forEach(function (th) {
    th.addEventListener('click', function () {
      var k = parseInt(th.getAttribute('data-k'), 10);
      if (state.sort === k) state.dir = -state.dir;
      else { state.sort = k; state.dir = (k === 0 || k === 2 || k === 3 || k === 4 || k === 13) ? 1 : -1; }
      writeHash(currentDetail()); render();
    });
  });
  document.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $('q').focus(); } });
  window.addEventListener('hashchange', function () { var d = readHash(); syncControls(); render(); showDetail(d); });

  function download(name, text, type) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type }));
    a.download = name; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }
  $('csvBtn').addEventListener('click', function () {
    var head = 'rank,slug,name,category,tvl_usd,change_7d,age_days,implied_value_usd,launch_odds,verdict,break_even_pct,net_usd_per_hour';
    var lines = [head].concat(filtered().map(function (r) { return [r[0], r[1], '"' + r[2].replace(/"/g, '""') + '"', r[3], r[5], r[7], r[8], r[9], r[10], V[r[13]], r[14], r[15]].join(','); }));
    download('token-radar-v8.csv', lines.join('\n') + '\n', 'text/csv');
  });
  $('jsonBtn').addEventListener('click', function () {
    var out = filtered().map(function (r) { return { rank: r[0], slug: r[1], name: r[2], category: r[3], tvl_usd: r[5], implied_value_usd: r[9], launch_odds: r[10], verdict: V[r[13]], break_even_pct: r[14] }; });
    download('token-radar-v8.json', JSON.stringify(out, null, 2) + '\n', 'application/json');
  });
  $('copyBtn').addEventListener('click', function () {
    var b = this; b.textContent = 'Copied';
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(location.href);
    setTimeout(function () { b.textContent = 'Copy link'; }, 1200);
  });

  var detail0 = readHash();
  syncControls();
  render();
  showDetail(detail0);
})();

// The token radar's entry program: one snapshot of the protocol universe in,
// one ranked board and one dashboard-dossier out. Node 22's standard library
// only, so it runs as-is under `node main.ts` with no flags, no build and no
// install. It reads the snapshot, fits the value model and the launch odds
// from the snapshot itself, ranks every rankable pre-token protocol, writes
// board.json and the dashboard (with its data) into the output directory, and
// writes dossier.json through the kit's own buildDossier, so the dossier the
// scorer recomputes is byte for byte the one this program wrote.
//
//   node main.ts [--input <snapshot.json>] [--out <dir>]
//
// Defaults: /input/snapshot.json and /output, the sandbox's paths. The program
// is deterministic: no clock, no unseeded randomness, every iteration in a
// fixed order, and the dossier builder writes canonical JSON with no
// timestamps. Run it twice and the outputs are byte-identical.

import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-board.ts';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';

/** A command-line flag's value, or null when the flag is absent. */
function flagValue(argv: string[], flag: string): string | null {
  const i = argv.indexOf(flag);
  return i >= 0 && i + 1 < argv.length ? argv[i + 1]! : null;
}

/** The whole run. */
function main(): void {
  const argv = process.argv.slice(2);
  const input = flagValue(argv, '--input') ?? '/input/snapshot.json';
  const out = flagValue(argv, '--out') ?? '/output';
  const repoRoot = dirname(fileURLToPath(import.meta.url));

  const snapshot = parseSnapshot(readFileSync(input, 'utf8'));
  const { board, radar, value } = buildRadar(snapshot);

  const issue = boardIssue(board, snapshot);
  if (issue !== null) throw new Error(`board refused: ${issue}`);

  const ig = radar.integrity;
  const accounted = ig.ranked + ig.live_with_mcap + ig.live_no_mcap + ig.excluded_category + ig.excluded_versioned + ig.excluded_wrapped;
  if (accounted !== ig.total) {
    throw new Error(`integrity: ${accounted} of ${ig.total} protocols accounted for`);
  }

  // The dashboard: the page's own files, plus the data this run generated.
  const dashOut = join(out, 'dashboard');
  mkdirSync(dashOut, { recursive: true });
  for (const name of ['index.html', 'app.css', 'app.js']) {
    copyFileSync(join(repoRoot, 'dashboard', name), join(dashOut, name));
  }
  writeFileSync(join(dashOut, 'data.js'), dataScript(radar));

  // The screenshots: the repo's own, copied into the output.
  const shotsOut = join(out, 'screenshots');
  mkdirSync(shotsOut, { recursive: true });
  const shotsDir = join(repoRoot, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((n) => /\.(png|jpe?g)$/i.test(n) && !n.startsWith('.')).sort()
    : [];
  for (const name of shots) copyFileSync(join(shotsDir, name), join(shotsOut, name));

  writeFileSync(join(out, 'board.json'), `${JSON.stringify(board, null, 2)}\n`);

  if (shots.length === 0) {
    console.log('board.json and dashboard/ written; no screenshots yet, so no dossier.json this run.');
  } else {
    const dossier = buildDossier(out, {
      text_max_bytes: 65536,
      screenshots: { max: 3, max_bytes: 524288 },
      dashboard: { max_files: 400, max_bytes: 4194304 },
    });
    writeFileSync(join(out, 'dossier.json'), dossier);
    console.log(`dossier.json: ${dossier.length} bytes`);
  }

  const verdicts = { FARM: 0, THIN: 0, SKIP: 0 };
  for (const r of board) verdicts[r.farm.verdict]++;
  console.log(`snapshot ${snapshot.as_of}: ${snapshot.protocols.length} protocols, floor $${snapshot.floor_usd}`);
  console.log(`board: ${board.length} rows (${radar.watchlist_size} watchlist + ${radar.early_size} early)`);
  console.log(`value: log(mcap) = ${value.intercept.toFixed(3)} + ${value.slope.toFixed(3)} log(TVL), R2 ${value.r2.toFixed(3)}, ${value.peers} peers`);
  console.log(`held-out: LOO MAE ${value.loo_mae.toFixed(3)} vs baseline ${value.base_loo_mae.toFixed(3)} (x${value.loo_factor.toFixed(2)}), walk-forward ${value.wf_mae.toFixed(3)} vs ${value.base_wf_mae.toFixed(3)} (x${value.wf_factor.toFixed(2)})`);
  console.log(`odds: h0 ${radar.odds.h0_per_day}/day, tau ${radar.odds.tau_days} days; own-token share ${radar.own_token_share}`);
  console.log(
    `integrity: ${ig.ranked} ranked + ${ig.live_with_mcap} live-with-mcap + ${ig.live_no_mcap} live-no-mcap + ${ig.excluded_category} excluded-category + ${ig.excluded_versioned} excluded-versioned + ${ig.excluded_wrapped} excluded-wrapped = ${ig.total}`,
  );
  console.log(`verdicts: FARM ${verdicts.FARM}, THIN ${verdicts.THIN}, SKIP ${verdicts.SKIP}`);
  console.log(`top 5: ${board.slice(0, 5).map((r) => `${r.rank}. ${r.name} $${r.implied_value_usd.toLocaleString('en-US')}`).join(' | ')}`);
  console.log(`wrote ${join(out, 'board.json')}, ${join(out, 'dashboard/')}`);
}

main();

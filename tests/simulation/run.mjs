// Gesamter Simulationstest: npm run simulate  (mit LIVE_URL=... auch gegen die veröffentlichte Seite)
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const PORT = 4288;
const rows = [];
const collect = (label, command, args, env = {}) => {
  console.log(`\n== ${label}`);
  const run = spawnSync(command, args, { encoding: 'utf8', env: { ...process.env, ...env }, maxBuffer: 64 * 1024 * 1024 });
  const output = `${run.stdout}\n${run.stderr}`;
  for (const line of output.split('\n').filter((l) => l.startsWith('RESULT|'))) {
    const [, area, name, status, detail] = line.split('|');
    rows.push({ area, name, status, detail });
    console.log(`${status}  ${area}  ${name}: ${detail}`);
  }
  if (run.status !== 0) {
    rows.push({ area: '-', name: `${label} abgebrochen`, status: 'FAIL', detail: output.slice(-600) });
    console.log(output.slice(-2000));
  }
  return run.status === 0;
};
const gate = (label, command, args) => {
  const ok = spawnSync(command, args, { stdio: 'ignore' }).status === 0;
  rows.push({ area: 'Basis', name: label, status: ok ? 'PASS' : 'FAIL', detail: `${command} ${args.join(' ')}` });
  console.log(`${ok ? 'PASS' : 'FAIL'}  Basis  ${label}`);
};

gate('Unit-Tests', 'npx', ['vitest', 'run', 'src']);
gate('Tests des Kursabrufs', 'python3', ['-m', 'unittest', 'discover', '-s', 'scripts']);
gate('Typprüfung und Build', 'npm', ['run', 'build']);
gate('Bekannte Sicherheitslücken (npm audit)', 'npm', ['audit', '--audit-level=moderate']);
collect('Logik, Pipeline, Kalender', 'npx', ['vitest', 'run', '--config', 'tests/simulation/vitest.config.ts']);

// --bypass-lock: eine nebenher laufende Vorschau soll den Test nicht blockieren.
const server = spawn('node', ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort', '--bypass-lock'], { stdio: 'ignore' });
try {
  const url = `http://localhost:${PORT}/`;
  for (let i = 0; i < 50 && !(await fetch(url).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 200));
  collect('Browser', 'node', ['tests/simulation/browser.cjs', url, 'BEFG']);
  if (process.env.LIVE_URL) collect('Live-Seite', 'node', ['tests/simulation/browser.cjs', url, 'H']);
} finally {
  server.kill();
}

const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
const failed = rows.filter((r) => r.status !== 'PASS').length;
mkdirSync('tests/simulation/out', { recursive: true });
writeFileSync('tests/simulation/out/results.json', JSON.stringify({ commit, at: new Date().toISOString(), failed, rows }, null, 2));
console.log(`\n${rows.length - failed} von ${rows.length} Prüfungen bestanden.`);
process.exit(failed ? 1 : 0);

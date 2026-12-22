// Browser-Simulation. Braucht Playwright: npm i --no-save playwright && npx playwright install chromium
// Aufruf: node browser.cjs <url> <teile, z. B. UEFG>
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const { writeFileSync, mkdtempSync, readFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');

const BASE = process.argv[2];
const PARTS = process.argv[3] ?? 'BEFG';
const universe = JSON.parse(readFileSync('src/config/universe.json', 'utf8'));
const tickerByName = new Map(universe.assets.map((a) => [a.name, a.ticker]));
const ids = ['vorsichtig', 'ausgewogen', 'klassiker', 'offensiv', 'zocker'];

const result = (area, name, ok, detail) =>
  console.log(`RESULT|${area}|${name}|${ok ? 'PASS' : 'FAIL'}|${String(detail).replace(/[|\n]/g, ' ')}`);

let seed = 20261222;
const rand = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
const pick = (list) => list[Math.floor(rand() * list.length)];
const between = (a, b) => a + Math.floor(rand() * (b - a + 1));

async function open(browser, url, options = {}, prepare) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'de-DE', ...options });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => d.dismiss().catch(() => {}));
  if (prepare) await prepare(page);
  await page.goto(url);
  return { context, page, errors };
}

const number = (text) => Number(text.replace(/[^\d,-]/g, '').replace(',', '.'));

/** B: Zahlen vom Bildschirm ablesen und in Python nachrechnen. */
async function screenNumbers(browser) {
  const { context, page, errors } = await open(browser, BASE);
  const cases = [];
  for (let i = 0; i < 60; i++) {
    const settings = { mode: i % 2 ? 'plan' : 'lump', capital: between(1000, 500000), rate: between(25, 3000) };
    const date = new Date(Date.UTC(2026, 0, 1 + between(0, 354))).toISOString().slice(0, 10);
    const v = pick(ids);
    await page.goto(`${BASE}?d=${date}&v=${v}&r=${v}:${between(0, 9)}&k=${settings.capital}&sp=${settings.rate}${settings.mode === 'plan' ? '&s=plan' : ''}`);
    await page.waitForSelector('#detail table.positions tbody tr');
    const rows = await page.$$eval('#detail table.positions tbody tr', (trs) =>
      trs.map((tr) => [tr.querySelector('th').firstChild.textContent, tr.children[1].textContent]));
    const shown = await page.$$eval('#detail .metrics dd', (dds) => dds.map((d) => d.childNodes[0].textContent));
    cases.push({
      settings,
      positions: rows.map(([name, weight]) => ({ ticker: tickerByName.get(name), weight: number(weight) })),
      shown: { endValue: number(shown[0]), totalReturn: number(shown[1]), maxDrawdown: number(shown[2]), volatility: number(shown[3]) },
    });
  }
  const file = join(mkdtempSync(join(tmpdir(), 'ui-')), 'ui.json');
  writeFileSync(file, JSON.stringify(cases));
  process.stdout.write(execFileSync('python3', ['tests/simulation/oracle.py', file, '--ui'], { encoding: 'utf8' }));
  result('B', 'Keine Fehler beim Ablesen', errors.length === 0, errors.slice(0, 3).join('; ') || '60 Seitenaufrufe');
  await context.close();
}

/** E: zufällige Bedienung. */
async function monkey(browser, actions, label) {
  const { context, page, errors } = await open(browser, BASE);
  await page.waitForSelector('.hero');
  const broken = [];
  const kinds = new Map();
  let done = 0;
  const times = [];
  for (let i = 0; i < actions; i++) {
    const kind = pick(['button', 'button', 'button', 'label', 'number', 'number', 'range', 'select', 'date', 'summary', 'hover', 'reload', 'size']);
    const started = Date.now();
    try {
      if (kind === 'reload') {
        if (rand() > 0.15) continue;
        await page.reload();
      } else if (kind === 'size') {
        if (rand() > 0.3) continue;
        await page.setViewportSize({ width: pick([320, 390, 768, 1280]), height: 844 });
      } else if (kind === 'date') {
        await page.locator('#date').fill(new Date(Date.UTC(2026, 0, between(1, 356))).toISOString().slice(0, 10), { timeout: 2000 });
      } else {
        const selector = { button: 'button:enabled', label: '.segmented label', number: 'input[type=number]', range: 'input[type=range]', select: '#mixer select', summary: 'summary', hover: '.plot' }[kind];
        const all = page.locator(selector);
        const count = await all.count();
        if (!count) continue;
        const el = all.nth(between(0, count - 1));
        if (kind === 'number') {
          await el.fill(pick(['', '0', '-5', '1', '50', '100', '101', '999999999999', '3.5', '10000']), { timeout: 2000 });
          if (rand() > 0.5) await el.press('Enter', { timeout: 2000 });
        } else if (kind === 'range') {
          await el.focus({ timeout: 2000 });
          for (let k = between(1, 30); k; k--) await page.keyboard.press(pick(['ArrowLeft', 'ArrowRight', 'Home', 'End']));
        } else if (kind === 'select') {
          const values = await el.locator('option').evaluateAll((o) => o.map((x) => x.value).filter(Boolean));
          if (values.length) await el.selectOption(pick(values), { timeout: 2000 });
        } else if (kind === 'hover') {
          await el.hover({ position: { x: between(5, 250), y: between(5, 150) }, timeout: 2000 });
        } else {
          await el.click({ timeout: 2000 });
        }
      }
    } catch (e) {
      // Ein Element kann verschwinden oder verdeckt sein; das ist kein Fehler der App.
      if (!/Timeout|detached|not attached|not stable/i.test(e.message)) broken.push(`Aktion ${i} ${kind}: ${e.message.split('\n')[0]}`);
      continue;
    }
    done++;
    times.push(Date.now() - started);
    kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
    await page.waitForSelector('.hero', { timeout: 5000 }).catch(() => broken.push(`Aktion ${i} ${kind}: Depot des Tages verschwunden`));
    const text = await page.evaluate(() => document.body.innerText);
    const bad = text.match(/NaN|undefined|Infinity|\[object|schiefgegangen/);
    if (bad) broken.push(`Aktion ${i} ${kind}: „${bad[0]}“ sichtbar bei ${page.url()}`);
    if (broken.length > 5) break;
  }
  result(label, `${actions} zufällige Aktionen`, broken.length === 0 && errors.length === 0,
    `${done} ausgeführt, ${errors.length} Laufzeitfehler, ${broken.length} Auffälligkeiten ${[...errors, ...broken].slice(0, 3).join('; ')}`);
  await context.close();
}

async function endurance(browser) {
  const { context, page, errors } = await open(browser, BASE);
  await page.waitForSelector('#detail');
  const click = async (n) => {
    const started = Date.now();
    for (let i = 0; i < n; i++) await page.locator('#detail button.primary').click();
    return (Date.now() - started) / n;
  };
  const session = await context.newCDPSession(page);
  const heap = async () => {
    await session.send('HeapProfiler.collectGarbage');
    return (await session.send('Runtime.getHeapUsage')).usedSize / 1e6;
  };
  const early = await click(30);
  const before = await heap();
  await click(240);
  const late = await click(30);
  const after = await heap();
  result('E', '300-mal würfeln', errors.length === 0 && late < early * 2 + 50 && after < before * 1.5 + 5,
    `je Klick ${early.toFixed(0)} ms am Anfang, ${late.toFixed(0)} ms am Ende; Speicher ${before.toFixed(0)} → ${after.toFixed(0)} MB`);
  await context.close();
}

/** F: Störfälle. */
async function faults(browser) {
  const real = readFileSync('public/data/prices.json', 'utf8');
  const emptied = JSON.parse(real);
  for (const s of Object.values(emptied.series)) { s.dates = []; s.close = []; }
  const noBenchmark = JSON.parse(real);
  delete noBenchmark.series[universe.benchmark];
  const dead = JSON.parse(real);
  const cut = dead.series['SAP.DE'];
  cut.dates.splice(-40);
  cut.close.splice(-40);
  const bodies = [
    ['Datei fehlt (404)', { status: 404 }],
    ['Serverfehler (500)', { status: 500 }],
    ['Kein JSON', { body: '<html>Fehler</html>' }],
    ['Abgeschnitten', { body: real.slice(0, 5000) }],
    ['Leeres Objekt', { body: '{}' }],
    ['Keine Reihen', { body: '{"series":{},"fx":{}}' }],
    ['Leere Reihen', { body: JSON.stringify(emptied) }],
    ['Ohne Vergleichs-ETF', { body: JSON.stringify(noBenchmark) }],
    ['Verbindung weg', null],
  ];
  const bad = [];
  for (const [name, reply] of bodies) {
    const { context, page, errors } = await open(browser, BASE, {}, (p) =>
      p.route('**/data/prices.json', (r) => (reply ? r.fulfill(reply) : r.abort())));
    const alert = await page.locator('[role=alert]').first().innerText({ timeout: 8000 }).catch(() => '');
    const title = await page.locator('h1').count();
    if (!alert || !title || errors.length) bad.push(`${name}: ${errors[0] ?? 'keine Meldung'}`);
    await context.close();
  }
  result('F', 'Kaputte oder fehlende Kurse zeigen eine Meldung', bad.length === 0, `${bodies.length} Fälle, ${bad.length} Fehler ${bad.join('; ')}`);

  {
    const { context, page, errors } = await open(browser, BASE, {}, (p) =>
      p.route('**/data/prices.json', (r) => r.fulfill({ body: JSON.stringify(dead) })));
    const ok = await page.waitForSelector('.hero', { timeout: 8000 }).then(() => true, () => false);
    const text = ok ? await page.innerText('main') : '';
    result('F', 'Delistete Aktie: App läuft weiter und sagt es', ok && /nicht dabei: SAP/.test(text) && !errors.length, ok ? 'SAP ausgelassen und genannt' : errors[0]);
    await context.close();
  }

  {
    let release;
    const gate = new Promise((r) => (release = r));
    const { context, page } = await open(browser, BASE, {}, (p) => p.route('**/data/prices.json', async (r) => { await gate; await r.continue(); }));
    const loading = await page.getByText('Kurse werden geladen').isVisible().catch(() => false);
    release();
    const loaded = await page.waitForSelector('.hero', { timeout: 8000 }).then(() => true, () => false);
    result('F', 'Langsames Netz', loading && loaded, `Ladehinweis ${loading}, danach Inhalt ${loaded}`);
    await context.close();
  }

  {
    const { context, page, errors } = await open(browser, BASE, {}, (p) => p.addInitScript(() => {
      Storage.prototype.getItem = Storage.prototype.setItem = () => { throw new Error('gesperrt'); };
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('gesperrt')) } });
    }));
    await page.waitForSelector('.hero');
    await page.getByRole('button', { name: /Dunkel|Hell/ }).click();
    await page.getByRole('button', { name: 'Link teilen' }).click();
    await page.waitForTimeout(300);
    result('F', 'Speicher und Zwischenablage gesperrt', !errors.length, errors[0] ?? 'Dunkelmodus und Teilen ohne Fehler');
    await context.close();
  }

  {
    const x = encodeURIComponent('<img src=x onerror=window.pwned=1>');
    const links = [`m=${x}:100`, `d=${x}`, `v=${x}`, `r=${x}:1`, 'r=__proto__:1,constructor:2', 'm=__proto__:100,constructor:100,toString:100',
      'v=constructor', 'k=1e309&sp=-1', 'r=klassiker:99999999999999999999', `m=${'EUNL.DE:50,'.repeat(500)}`, 'm=', 'd=2000-01-01', 'd=9999-12-31', 's=plan&sp=NaN', '%E0%A4%A'];
    const failures = [];
    for (const query of links) {
      const { context, page, errors } = await open(browser, `${BASE}?${query}`);
      const ok = await page.waitForSelector('.hero', { timeout: 8000 }).then(() => true, () => false);
      const text = await page.evaluate(() => document.body.innerText);
      const pwned = await page.evaluate(() => window.pwned);
      if (!ok || pwned || errors.length || /NaN|undefined|Infinity/.test(text)) failures.push(`${query.slice(0, 40)}: ${errors[0] ?? 'Anzeige fehlerhaft'}`);
      await context.close();
    }
    result('F', 'Manipulierte Links', failures.length === 0, `${links.length} Links, ${failures.length} Fehler ${failures.slice(0, 3).join('; ')}`);
  }
}

/** G: Geräte und Barrierefreiheit. */
async function devices(browser) {
  const axe = require.resolve('axe-core/axe.min.js');
  const overflow = [];
  const violations = new Set();
  let views = 0;
  for (const width of [320, 360, 390, 768, 1280, 1920]) {
    for (const colorScheme of ['light', 'dark']) {
      const { context, page } = await open(browser, `${BASE}?m=EUNL.DE:60,IS3N.DE:40&s=plan`, { viewport: { width, height: 900 }, colorScheme });
      await page.waitForSelector('#mixer .metrics');
      for (const summary of await page.locator('summary').all()) await summary.click().catch(() => {});
      for (let y = 0; y < 9000; y += 700) { await page.mouse.wheel(0, 700); await page.waitForTimeout(40); }
      await page.waitForTimeout(400);
      views++;
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (extra > 0) overflow.push(`${width}px ${colorScheme}: ${extra}px`);
      await page.addScriptTag({ path: axe });
      for (const v of await page.evaluate(async () => (await window.axe.run()).violations.map((x) => `${x.id} (${x.nodes[0].target})`))) violations.add(`${v} bei ${width}px ${colorScheme}`);
      await context.close();
    }
  }
  result('G', 'Kein Querscrollen von 320 bis 1920 px', overflow.length === 0, `${views} Ansichten, ${overflow.length} mit Überlauf ${overflow.slice(0, 4).join('; ')}`);
  result('G', 'axe ohne Verstöße', violations.size === 0, `${views} Ansichten mit offenen Tabellen und Mixer, ${violations.size} Verstöße ${[...violations].slice(0, 4).join('; ')}`);

  const { context, page, errors } = await open(browser, BASE, { viewport: { width: 1280, height: 900 } });
  await page.waitForSelector('.hero .recharts-line');
  const reached = new Set();
  const invisible = [];
  for (let i = 0; i < 120; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const style = getComputedStyle(el.matches('.segmented input') ? el.nextElementSibling : el);
      // Im Datumsfeld zeichnet der Browser den Rahmen ums Kalendersymbol selbst; von außen ist er nicht messbar.
      const native = el.type === 'date' && !el.matches(':focus-visible');
      return { name: (el.getAttribute('aria-label') || el.innerText || el.id || el.name || el.tagName).trim().split('\n')[0], outline: native || style.outlineStyle !== 'none' };
    });
    if (info) { reached.add(info.name); if (!info.outline) invisible.push(info.name); }
  }
  await page.getByRole('button', { name: /Nochmal würfeln/ }).focus();
  await page.keyboard.press('Enter');
  const rolled = await page.getByText('Wurf Nr. 2').isVisible();
  await page.locator('.segmented input').first().focus();
  await page.keyboard.press('ArrowRight');
  const plan = /Sparraten/.test(await page.innerText('.hero .big'));
  result('G', 'Bedienung nur mit Tastatur', rolled && plan && !errors.length && invisible.length === 0,
    `${reached.size} Elemente per Tab erreicht, würfeln ${rolled}, Sparplan per Pfeiltaste ${plan}, ohne sichtbaren Fokus: ${[...new Set(invisible)].slice(0, 4).join(', ') || 'keine'}`);
  await context.close();
}

/** H: veröffentlichte Seite gegen lokalen Build desselben Stands. */
async function live(browser, liveUrl) {
  const read = async (url) => {
    const { context, page, errors } = await open(browser, url);
    await page.waitForSelector('.hero .recharts-line', { timeout: 30000 });
    const data = {
      stand: await page.innerText('.stand'), hero: await page.innerText('.hero .big'),
      holdings: await page.innerText('.holdings'), metrics: await page.innerText('#detail .metrics'), errors,
    };
    await context.close();
    return data;
  };
  const a = await read(BASE);
  const b = await read(liveUrl);
  const same = ['stand', 'hero', 'holdings', 'metrics'].filter((k) => a[k] !== b[k]);
  result('H', 'Live-Seite zeigt dieselben Zahlen wie lokal', same.length === 0 && b.errors.length === 0,
    same.length ? `Unterschiede: ${same.join(', ')} (lokal „${a.hero}“, live „${b.hero}“)` : `${b.hero} ${b.stand.split('·')[0].trim()}, ${b.errors.length} Fehler`);
}

(async () => {
  const liveUrl = process.env.LIVE_URL;
  const proxy = PARTS === 'H' && process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined;
  const browser = await chromium.launch({ proxy });
  const run = async (part, fn) => {
    if (!PARTS.includes(part)) return;
    try { await fn(); } catch (e) { result(part, 'Prüfung lief durch', false, e.message.split('\n')[0]); }
  };
  await run('B', () => screenNumbers(browser));
  await run('E', async () => { await monkey(browser, 1500, 'E'); await endurance(browser); });
  await run('F', () => faults(browser));
  await run('G', () => devices(browser));
  await run('H', () => live(browser, liveUrl));
  await browser.close();
})();

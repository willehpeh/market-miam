#!/usr/bin/env node
// Builds (with --build) the development configuration (apiBaseUrl http://localhost:3000)
// into dist/baseline-ssr, starts stub-api.mjs and the SSR server, runs the checks, stops both.
// Usage: node ssr-check.mjs [--build] [--browser]   (--browser adds check (e): Chromium hydration check)
// Check (f): the basket page is left to the browser.
import { execSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { request } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '../..');
const outDir = 'dist/baseline-ssr';
const server = join(repo, outDir, 'server/server.mjs');
const STUB_PORT = 3000, APP_PORT = 4000;

if (process.argv.includes('--build') || !existsSync(server)) {
  execSync(`npx nx run customer-frontend:build:development --output-path=${outDir} --skip-nx-cache`, { cwd: repo, stdio: 'inherit' });
}

const children = [];
const spawnLogged = (name, cmd, args, env = {}) => {
  const c = spawn(cmd, args, { cwd: repo, env: { ...process.env, ...env }, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  const pipe = (s) => s.on('data', (d) => process.env.VERBOSE && process.stdout.write(d));
  pipe(c.stdout); pipe(c.stderr);
  children.push(c);
  return { c, lines: [] };
};

const stubLog = [];
const stub = spawn('node', [join(here, 'stub-api.mjs'), String(STUB_PORT)], { detached: true, stdio: ['ignore', 'pipe', 'inherit'] });
children.push(stub);
stub.stdout.on('data', (d) => String(d).split('\n').filter(Boolean).forEach((l) => {
  const m = l.match(/^\[stub\] #(\d+) (\S+) (\S+)/);
  if (m && m[3] !== '/health' && m[3] !== '/ready') stubLog.push({ t: Date.now(), n: +m[1], method: m[2], path: m[3], line: l });
}));
const app = spawn('node', [server], { cwd: repo, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, PORT: String(APP_PORT) } });
children.push(app);
let appOut = '';
app.stdout.on('data', (d) => (appOut += d));
app.stderr.on('data', (d) => (appOut += d));

const stop = () => {
  for (const c of children) { try { process.kill(-c.pid, 'SIGTERM'); } catch {} }
};
process.on('SIGINT', () => { stop(); process.exit(130); });

const get = (path, host) => new Promise((resolve, reject) => {
  const r = request({ host: '127.0.0.1', port: APP_PORT, path, headers: host ? { host } : {} }, (res) => {
    let b = ''; res.setEncoding('utf8'); res.on('data', (d) => (b += d)); res.on('end', () => resolve({ status: res.statusCode, body: b }));
  });
  r.on('error', reject); r.setTimeout(30000, () => r.destroy(new Error('timeout'))); r.end();
});
const waitFor = async (fn, what) => {
  for (let i = 0; i < 60; i++) { try { await fn(); return; } catch { await new Promise((r) => setTimeout(r, 500)); } }
  throw new Error(`timed out waiting for ${what}\n${appOut}`);
};

const results = [];
const report = (id, ok, detail) => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} (${id}) ${detail}`); };

const browserCheck = async () => {
  const { chromium } = (await import('node:module')).createRequire(import.meta.url)('@playwright/test');
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
    await ctx.route('https://res.cloudinary.com/**', (r) => r.fulfill({ status: 200, contentType: 'image/png', body: PIXEL }));
    const pg = await ctx.newPage();
    const msgs = [], browserReqs = [];
    pg.on('console', (m) => msgs.push({ type: m.type(), text: m.text() }));
    pg.on('pageerror', (e) => msgs.push({ type: 'pageerror', text: String(e) }));
    pg.on('request', (r) => { if (r.url().startsWith('http://localhost:' + STUB_PORT)) browserReqs.push(`${r.method()} ${new URL(r.url()).pathname}`); });
    const failed = [], http4xx = [];
    pg.on('response', (r) => { if (r.status() >= 400) http4xx.push(`${r.status()} ${r.request().method()} ${r.url()}`); });
    pg.on('requestfailed', (r) => { if (r.url().startsWith('http://localhost:' + STUB_PORT)) failed.push(`${r.method()} ${new URL(r.url()).pathname}: ${r.failure()?.errorText}`); });
    const base = stubLog.length;
    let docAt = 0;
    pg.on('response', (r) => { if (r.request().resourceType() === 'document' && !docAt) docAt = Date.now(); });
    await pg.goto(`http://localhost:${APP_PORT}/?subdomain=acme`, { waitUntil: 'networkidle' });
    await pg.waitForTimeout(2000);
    const phase = stubLog.slice(base);
    const ssr = phase.filter((r) => r.t <= docAt), after = phase.filter((r) => r.t > docAt);

    const bad = msgs.filter((m) => ['error', 'warning', 'pageerror'].includes(m.type));
    const hyd = msgs.filter((m) => /NG0[5]0\d|hydrat|mismatch/i.test(m.text));
    const hydErr = hyd.filter((m) => m.type !== 'log' && m.type !== 'info' && m.type !== 'debug');
    report('e1', bad.length === 0 && hydErr.length === 0, `${bad.length} console error/warning message(s), ${hydErr.length} hydration error/warning(s)`);
    for (const m of bad) console.log(`      [${m.type}] ${m.text}`);
    if (http4xx.length) console.log(`info  HTTP >=400 responses seen by the browser: ${http4xx.join(', ')}`);
    const info = hyd.filter((m) => !bad.includes(m));
    console.log(`info  hydration log message(s): ${info.length ? info.map((m) => `[${m.type}] ${m.text}`).join(' | ') : '(none printed)'}`);
    console.log(`info  all console messages: ${msgs.length}`);

    const fmt = (rs) => rs.map((r) => `#${r.n} ${r.method} ${r.path}`).join(', ') || '(none)';
    const sfAfter = after.filter((r) => r.path === '/api/public/storefront/acme');
    const sfBrowser = browserReqs.filter((r) => r === 'GET /api/public/storefront/acme');
    report('e2', sfAfter.length === 0 && sfBrowser.length === 0, `stub requests during SSR of the browser's page load: ${ssr.length} [${fmt(ssr)}]; after document response (+network idle +2s): ${after.length} [${fmt(after)}]; storefront GETs after: stub ${sfAfter.length}, browser-side ${sfBrowser.length}`);

    const counts = {};
    for (const r of browserReqs) counts[r] = (counts[r] || 0) + 1;
    console.log(`info  (e3) requests made by the browser to the stub: ${Object.entries(counts).map(([k, v]) => `${k} x${v}`).join(', ') || '(none)'}; failed in browser: ${failed.join('; ') || '(none)'}`);
    const afterCounts = {};
    for (const r of after) afterCounts[`${r.method} ${r.path}`] = (afterCounts[`${r.method} ${r.path}`] || 0) + 1;
    console.log(`info  (e3) stub-side requests after document response: ${Object.entries(afterCounts).map(([k, v]) => `${k} x${v}`).join(', ') || '(none)'}`);

    const used = 'role list named Au menu > button named Bœuf bourguignon';
    const card = pg.getByRole('list', { name: 'Au menu' }).getByRole('button', { name: /Bœuf bourguignon/ });
    const visible = await card.isVisible().catch(() => false);
    let opened = false, err = '';
    try {
      await card.click({ timeout: 5000 });
      await pg.waitForFunction(() => !!document.querySelector('dialog[open]'), null, { timeout: 5000 });
      opened = true;
    } catch (e) { err = ' ' + String(e.message).split('\n')[0]; }
    report('e4', visible && opened, `card found via ${used}; visible: ${visible}; <dialog open> after click: ${opened}${err}`);

    const inView = (locator) => locator.evaluate((el) => { const box = el.getBoundingClientRect(); return box.top >= 0 && box.bottom <= innerHeight; }).catch(() => false);
    let promptInView = false, addInView = false, err5 = '';
    try {
      await pg.keyboard.press('Escape');
      await pg.waitForFunction(() => !document.querySelector('dialog[open]'), null, { timeout: 5000 });
      await pg.setViewportSize({ width: 390, height: 660 });
      await pg.getByRole('list', { name: 'Au menu' }).getByRole('button', { name: /Samoussas/ }).click({ timeout: 5000 });
      await pg.waitForFunction(() => !!document.querySelector('dialog[open]'), null, { timeout: 5000 });
      await pg.waitForTimeout(500);
      const actions = pg.getByRole('group', { name: 'Actions' });
      promptInView = await inView(actions);
      await pg.getByRole('radio').first().check({ timeout: 5000 });
      addInView = await inView(actions.getByRole('button', { name: /^Ajouter au panier/ }));
    } catch (e) { err5 = ' ' + String(e.message).split('\n')[0]; }
    report('e5', promptInView && addInView, `dish with formats at 390x660: actions in view on opening: ${promptInView}; add button in view once a format is chosen: ${addInView}${err5}`);
  } finally {
    await browser.close().catch(() => {});
  }
};

try {
  await waitFor(() => new Promise((res, rej) => request({ port: STUB_PORT, host: '127.0.0.1', path: '/health' }, (r) => { r.resume(); res(); }).on('error', rej).end()), 'stub');
  await waitFor(() => new Promise((res, rej) => request({ port: APP_PORT, host: '127.0.0.1', path: '/favicon.ico' }, (r) => { r.resume(); res(); }).on('error', rej).end()), 'ssr server');
  stubLog.length = 0;

  const page = await get('/?subdomain=acme', 'localhost:' + APP_PORT);
  const during = stubLog.slice();
  const html = page.body;

  report('a', page.status === 200, `GET http://localhost:${APP_PORT}/?subdomain=acme -> HTTP ${page.status} (${html.length} bytes)`);

  const hasDish = html.includes('Bœuf bourguignon'), hasVendor = html.includes('Chez Acme Traiteur'), hasTatin = html.includes('Tarte tatin');
  report('b', hasDish && hasVendor, `Bœuf bourguignon: ${hasDish}, vendor name "Chez Acme Traiteur": ${hasVendor}, Tarte tatin: ${hasTatin}`);

  const st = html.match(/<script id="ng-state"[^>]*>([\s\S]*?)<\/script>/);
  let detail = 'no <script id="ng-state"> found', ok = false;
  if (st) {
    let urls = [], bodies = '';
    try {
      const state = JSON.parse(st[1].replace(/\\u002F/g, '/'));
      for (const v of Object.values(state)) if (v && typeof v === 'object' && v.u) { urls.push(v.u); bodies += JSON.stringify(v.b); }
    } catch (e) { detail = 'ng-state is not valid JSON: ' + e.message; }
    const hasSf = urls.some((u) => /\/api\/public\/storefront\/acme$/.test(u)) && bodies.includes('Bœuf bourguignon');
    const hasOrd = urls.some((u) => /\/ordering$/.test(u));
    ok = hasSf;
    detail = `ng-state present (${st[1].length} chars); cached GETs: [${urls.join(', ')}]; storefront response cached: ${hasSf}; ordering response cached: ${hasOrd} (informational, not required)`;
  }
  report('c', ok, detail);

  const seq = during.map((r) => `#${r.n} ${r.method} ${r.path}`);
  const okD = during.length >= 1 && during[0].path === '/api/public/storefront/acme' && during.every((r) => r.path.startsWith('/api/public/storefront/acme'));
  report('d', okD, `stub saw ${during.length} request(s) during the render: ${seq.join(' -> ') || '(none)'}`);

  const basket = await get('/panier?subdomain=acme', 'localhost:' + APP_PORT);
  report('f', basket.status === 200 && !basket.body.includes('<app-basket-sheet'), `GET /panier?subdomain=acme -> HTTP ${basket.status}, rendered by the server: ${basket.body.includes('<app-basket-sheet')}; the basket lives in the tab, so the browser alone renders its page`);

  report('i', html.includes('<html lang="fr"'), `the page says it is in French: ${html.includes('<html lang="fr"')}`);
  const unknown = await get('/?subdomain=nobody', 'localhost:' + APP_PORT);
  report('g', unknown.status === 404 && unknown.body.includes('Boutique introuvable'), `GET /?subdomain=nobody -> HTTP ${unknown.status}, says Boutique introuvable: ${unknown.body.includes('Boutique introuvable')}`);
  const mentions = await get('/mentions-legales?subdomain=acme', 'localhost:' + APP_PORT);
  report('h', mentions.status === 200, `GET /mentions-legales?subdomain=acme -> HTTP ${mentions.status}`);

  if (process.argv.includes('--browser')) await browserCheck();

  const alt = await get('/', 'acme.localhost:' + APP_PORT);
  console.log(`info  Host: acme.localhost:${APP_PORT} -> HTTP ${alt.status}, contains Bœuf bourguignon: ${alt.body.includes('Bœuf bourguignon')}`);
} catch (e) {
  console.log('FAIL (error) ' + e.message);
  results.push(false);
} finally {
  stop();
  await new Promise((r) => setTimeout(r, 1000));
  try {
    const left = execSync(`ps -eo pid,args | grep -E "stub-api.mjs|baseline-ssr/server/server.mjs" | grep -v grep || true`).toString().trim();
    console.log(left ? `LEFTOVER PROCESSES:\n${left}` : 'no leftover processes');
  } catch {}
}
process.exit(results.length === (process.argv.includes('--browser') ? 12 : 8) && results.every(Boolean) ? 0 : 1);

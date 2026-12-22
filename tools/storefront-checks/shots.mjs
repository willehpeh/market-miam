// Usage: node shots.mjs <out-dir> [--build] [--sheet]. Screenshots the storefront and its carte, phone and
// desktop, from the development SSR build against the stub api with a later market; --sheet adds the open dish sheet.
import { execSync, spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { request } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('@playwright/test');

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '../..');
const out = process.argv[2];
mkdirSync(out, { recursive: true });
if (process.argv.includes('--build')) {
  execSync('npx nx run customer-frontend:build:development --output-path=dist/baseline-ssr --skip-nx-cache', { cwd: repo, stdio: 'ignore' });
}
const kids = [
  spawn('node', [join(here, 'stub-api.mjs'), '3000'], { detached: true, stdio: 'ignore', env: { ...process.env, STUB_LATER_MARKET: '1' } }),
  spawn('node', [join(repo, 'dist/baseline-ssr/server/server.mjs')], { cwd: repo, detached: true, stdio: 'ignore', env: { ...process.env, PORT: '4000' } }),
];
const up = (port) => new Promise((res, rej) => request({ host: '127.0.0.1', port, path: '/favicon.ico' }, (r) => { r.resume(); res(); }).on('error', rej).end());
for (const port of [3000, 4000]) {
  for (let i = 0; ; i++) { try { await up(port); break; } catch { if (i > 100) throw new Error(`port ${port}`); await new Promise((r) => setTimeout(r, 200)); } }
}
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
try {
  for (const [vw, vh] of [[390, 844], [1280, 900]]) {
    const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    await ctx.route('https://res.cloudinary.com/**', (r) => r.fulfill({ status: 200, contentType: 'image/png', body: PIXEL }));
    const pg = await ctx.newPage();
    for (const [name, path] of [['home', '/?subdomain=acme'], ['carte', '/carte?subdomain=acme']]) {
      await pg.goto(`http://localhost:4000${path}`, { waitUntil: 'networkidle' });
      await pg.waitForTimeout(1500);
      await pg.screenshot({ path: `${out}/${name}-${vw}.png`, fullPage: true });
      console.log(`${out}/${name}-${vw}.png`);
      if (name === 'home' && process.argv.includes('--sheet')) {
        await pg.getByRole('list', { name: 'Au menu' }).getByRole('button', { name: /Bœuf bourguignon/ }).click();
        await pg.waitForTimeout(600);
        await pg.screenshot({ path: `${out}/sheet-${vw}.png` });
        console.log(`${out}/sheet-${vw}.png`);
        await pg.keyboard.press('Escape');
      }
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  for (const k of kids) { try { process.kill(-k.pid); } catch {} }
}

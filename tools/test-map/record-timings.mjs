#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { logDurations, reportDurations } from './durations.mjs';
import { recordRun } from './timings.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const TIMINGS = resolve(HERE, 'timings.json');
const REPORTS = mkdtempSync(join(tmpdir(), 'test-map-timings-'));

const VITEST_SUITES = [
  { name: 'test', cwd: 'test', args: [] },
  { name: 'api', cwd: 'apps/api', args: [] },
  ...(process.env.TEST_POSTGRES_URL || process.env.DOCKER_HOST ? [{ name: 'test-container', cwd: 'test', args: ['--config', 'vitest.container.config.mts'] }] : []),
];
const ANGULAR_APPS = ['vendor-frontend', 'customer-frontend', 'admin-frontend'];
const NIGHTLY_PROJECTS = { 'api-scenario': 'apps/api', 'api-sandbox': 'apps/api' };

function timed(name, command, args, cwd) {
  const outputFile = join(REPORTS, `${name}.json`);
  console.log(`Timing ${name}…`);
  try {
    execFileSync(command, [...args, outputFile], { cwd: resolve(ROOT, cwd), stdio: ['ignore', 'ignore', 'inherit'] });
  } catch {
    console.log(`${name} had failures; its files are timed all the same.`);
  }
  return existsSync(outputFile) ? reportDurations(JSON.parse(readFileSync(outputFile, 'utf8')), ROOT) : {};
}

const fast = Object.assign(
  {},
  ...VITEST_SUITES.map(({ name, cwd, args }) => timed(name, 'npx', ['vitest', 'run', ...args, '--reporter=json', '--outputFile'], cwd)),
  ...ANGULAR_APPS.map((app) => timed(app, 'npx', ['nx', 'test', app, '--skip-nx-cache', '--coverage=false', '--reporters=json', '--outputFile'], '.')),
);

let timings = existsSync(TIMINGS) ? JSON.parse(readFileSync(TIMINGS, 'utf8')) : {};
timings = recordRun(timings, { takenAt: new Date().toISOString().slice(0, 10), machine: 'a cloud session', durations: fast });
for (const log of process.argv.slice(2)) {
  const text = readFileSync(log, 'utf8');
  timings = recordRun(timings, { takenAt: /\d{4}-\d{2}-\d{2}/.exec(text)[0], machine: 'GitHub’s runner', durations: logDurations(text, NIGHTLY_PROJECTS) });
}
timings = Object.fromEntries(Object.entries(timings).filter(([file]) => existsSync(join(ROOT, file))));
writeFileSync(TIMINGS, `${JSON.stringify(Object.fromEntries(Object.entries(timings).sort()), null, 2)}\n`);
console.log(`${Object.keys(fast).length} files timed here, ${Object.keys(timings).length} in ${TIMINGS}`);

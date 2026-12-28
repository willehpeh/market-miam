import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

const tracked = (...patterns) => execFileSync('git', ['-C', ROOT, 'ls-files', ...patterns], { encoding: 'utf8' }).trim().split('\n');

const namedIn = (files, naming) =>
  files.flatMap((file) => [...readFileSync(resolve(ROOT, file), 'utf8').matchAll(naming)].map(([, name]) => name)).sort();

test('every processor’s spec runs the processor contract, so none arrives unproved safe to repeat', () => {
  const processors = namedIn(tracked('packages/*/src/**/*.ts', 'apps/api/src/**/*.ts').filter((file) => !file.endsWith('.spec.ts')), /@CheckpointedProcessor\('([^']+)'\)/g);
  const underContract = namedIn(tracked('test/src/**/*.spec.ts'), /processorContract\('([^']+)'/g);

  assert.deepEqual(underContract, processors);
});

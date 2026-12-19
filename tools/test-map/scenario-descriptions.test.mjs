import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));

test('describes every scenario the map finds, and only those', () => {
  const scenarios = execFileSync('git', ['-C', resolve(HERE, '../..'), 'ls-files', '*.scenario.ts'], { encoding: 'utf8' })
    .trim()
    .split('\n');
  const descriptions = JSON.parse(readFileSync(resolve(HERE, 'scenario-descriptions.json'), 'utf8'));

  assert.deepEqual(Object.keys(descriptions).sort(), scenarios.sort());
});

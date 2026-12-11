import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCE = fileURLToPath(new URL('.', import.meta.url));
const BLUEPRINT = fileURLToPath(new URL('../../../../render.yaml', import.meta.url));
const EXAMPLE = fileURLToPath(new URL('../../.env.example', import.meta.url));

const required = readdirSync(SOURCE, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.ts') && !file.endsWith('.spec.ts') && !file.startsWith('testing'))
  .flatMap((file) => [...readFileSync(join(SOURCE, file), 'utf8').matchAll(/getOrThrow<string>\('([A-Z0-9_]+)'\)/g)])
  .map(([, key]) => key);

const declared = [...readFileSync(BLUEPRINT, 'utf8').matchAll(/^\s*-\s*key:\s*([A-Z0-9_]+)\s*$/gm)].map(([, key]) => key);

describe('The settings render.yaml gives the api', () => {
  it('are read from the source', () => {
    expect(required).toContain('DATABASE_CONNECTION_STRING');
  });

  it('include every one the api requires', () => {
    expect([...new Set(required)].filter((key) => !declared.includes(key))).toEqual([]);
  });
});

describe('The settings .env.example shows a developer', () => {
  const shown = [...readFileSync(EXAMPLE, 'utf8').matchAll(/^([A-Z0-9_]+)=/gm)].map(([, key]) => key);

  it('include every one the api requires', () => {
    expect([...new Set(required)].filter((key) => !shown.includes(key))).toEqual([]);
  });
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contrast } from '../../apps/design-showcase/src/lib/contrast.ts';

const AA = 4.5;
const WHITE = '#ffffff';

const TOKENS = readFileSync(new URL('../../packages/design-system/tokens.css', import.meta.url), 'utf8');

const TEXT_ON_ITS_BACKGROUNDS = [
  ['ink', 'canvas'],
  ['ink', 'surface'],
  ['ink', 'surface-sunk'],
  ['ink', 'warn-soft'],
  ['ink-soft', 'canvas'],
  ['ink-soft', 'surface'],
  ['ink-soft', 'surface-sunk'],
  ['muted', 'canvas'],
  ['muted', 'surface'],
  ['muted', 'surface-sunk'],
  ['placeholder', 'surface'],
  ['white', 'brand'],
  ['white', 'action'],
  ['white', 'ink'],
  ['brand', 'surface'],
  ['brand', 'canvas'],
  ['brand', 'surface-sunk'],
  ['brand-deep', 'brand-soft'],
  ['success', 'success-soft'],
  ['success', 'surface'],
  ['warn', 'warn-soft'],
  ['danger', 'danger-soft'],
  ['danger', 'surface'],
  ['white', 'danger'],
];

class Palette {
  constructor(colours) {
    this.colours = colours;
  }

  static terracotta() {
    return Palette.declaredUnder(/:root/);
  }

  static stand() {
    return Palette.terracotta().overlaidWith(Palette.declaredUnder(/\[data-theme="stand"\]/));
  }

  static declaredUnder(selector) {
    const [, block] = new RegExp(selector.source + '\\s*\\{([^}]*)\\}').exec(TOKENS);
    return new Palette(Object.fromEntries([...block.matchAll(/--mm-([a-z-]+):\s*(#[0-9a-f]{6})/g)].map(([, name, hex]) => [name, hex])));
  }

  overlaidWith(palette) {
    return new Palette({ ...this.colours, ...palette.colours });
  }

  unreadable(pairs) {
    return pairs.filter(([text, background]) => !(contrast(this.colour(text), this.colour(background)) >= AA)).map(([text, background]) => `${text} on ${background}`);
  }

  colour(name) {
    return name === 'white' ? WHITE : this.colours[name];
  }
}

test('every text colour of the terracotta palette reads at 4.5:1 or more on each background it is set on', () => {
  assert.deepEqual(Palette.terracotta().unreadable(TEXT_ON_ITS_BACKGROUNDS), []);
});

test('every text colour of the stand palette reads at 4.5:1 or more on each background it is set on', () => {
  assert.deepEqual(Palette.stand().unreadable(TEXT_ON_ITS_BACKGROUNDS), []);
});

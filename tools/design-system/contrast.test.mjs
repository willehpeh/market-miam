import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contrast } from '../../apps/design-showcase/src/lib/contrast.ts';

const AA = 4.5;
const WHITE = '#ffffff';

class Palette {
  constructor(colours) {
    this.colours = colours;
  }

  static terracotta() {
    const tokens = readFileSync(new URL('../../packages/design-system/tokens.css', import.meta.url), 'utf8');
    const [, root] = /:root\s*\{([^}]*)\}/.exec(tokens);
    return new Palette(Object.fromEntries([...root.matchAll(/--mm-([a-z-]+):\s*(#[0-9a-f]{6})/g)].map(([, name, hex]) => [name, hex])));
  }

  unreadable(pairs) {
    return pairs.filter(([text, background]) => !(contrast(this.colour(text), this.colour(background)) >= AA)).map(([text, background]) => `${text} on ${background}`);
  }

  colour(name) {
    return name === 'white' ? WHITE : this.colours[name];
  }
}

test('every text colour of the terracotta palette reads at 4.5:1 or more on each background it is set on', () => {
  const unreadable = Palette.terracotta().unreadable([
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
  ]);

  assert.deepEqual(unreadable, []);
});

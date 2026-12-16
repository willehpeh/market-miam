import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codeLines } from './code-lines.mjs';

test('counts the lines of code, leaving out blank lines and lines that are only comment', () => {
  const source = [
    "import { Clock } from '@market-miam/common';",
    '',
    '// a line comment',
    '/* a block comment',
    '   across lines */',
    'const due = clock.now(); // a comment after code',
    "const page = 'https://example.test/*not a comment*/';",
    '<!-- an HTML comment -->',
    '<p>Bonjour</p>',
    '   ',
  ].join('\n');

  assert.equal(codeLines(source), 4);
});

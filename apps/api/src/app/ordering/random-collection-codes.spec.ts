import { describe, expect, it } from 'vitest';
import { CollectionCode } from '@market-miam/ordering';
import { RandomCollectionCodes } from './random-collection-codes';

describe('RandomCollectionCodes', () => {
  it.each([
    ['the highest draw below a million', (below: number) => below - 1, '999999'],
    ['a draw of fewer digits, padded with zeros', () => 7, '000007'],
  ])('makes a code of %s', (_, draw, code) => {
    expect(new RandomCollectionCodes(draw).next()).toStrictEqual(new CollectionCode(code));
  });
});

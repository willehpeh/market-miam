import { Euros } from './euros';
import { NotAnAmountInCentsError } from './not-an-amount-in-cents.error';

describe('Euros', () => {
  it.each([
    ['a fraction of a cent', 12.5],
    ['a negative amount', -1],
    ['an amount that is not a number', NaN],
    ['an infinite amount', Infinity],
  ])('refuses %s', (_amount, cents) => {
    expect(() => Euros.ofCents(cents)).toThrow(NotAnAmountInCentsError);
  });
});

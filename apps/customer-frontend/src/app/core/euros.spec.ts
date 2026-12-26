import { Euros } from './euros';
import { NotAnAmountInCentsError } from './not-an-amount-in-cents.error';

describe('Euros', () => {
  it('refuses a fraction of a cent', () => {
    expect(() => Euros.ofCents(12.5)).toThrow(NotAnAmountInCentsError);
  });

  it('refuses a negative amount', () => {
    expect(() => Euros.ofCents(-1)).toThrow(NotAnAmountInCentsError);
  });
});

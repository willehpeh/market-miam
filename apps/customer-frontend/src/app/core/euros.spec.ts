import { Euros } from './euros';

class NotAnAmountInCentsError extends Error {}

describe('Euros', () => {
  it('refuses a fraction of a cent', () => {
    expect(() => Euros.ofCents(12.5)).toThrow(NotAnAmountInCentsError);
  });
});

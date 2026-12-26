import { NotAnAmountInCentsError } from './not-an-amount-in-cents.error';

export class Euros {
  private constructor(private readonly cents: number) {
    if (!Number.isInteger(cents) || cents < 0) {
      throw new NotAnAmountInCentsError(cents);
    }
  }

  static ofCents(cents: number): Euros {
    return new Euros(cents);
  }

  inCents(): number {
    return this.cents;
  }

  plus(other: Euros): Euros {
    return new Euros(this.cents + other.cents);
  }

  times(quantity: number): Euros {
    return new Euros(this.cents * quantity);
  }

  isMoreThan(other: Euros): boolean {
    return this.cents > other.cents;
  }

  label(): string {
    return `${(this.cents / 100).toFixed(2).replace('.', ',')} €`;
  }
}

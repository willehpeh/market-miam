export class Euros {
  private constructor(private readonly cents: number) {}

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

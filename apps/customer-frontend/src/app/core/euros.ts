export class Euros {
  private constructor(private readonly cents: number) {}

  static ofCents(cents: number): Euros {
    return new Euros(cents);
  }

  times(quantity: number): Euros {
    return new Euros(this.cents * quantity);
  }

  label(): string {
    return `${(this.cents / 100).toFixed(2).replace('.', ',')} €`;
  }
}

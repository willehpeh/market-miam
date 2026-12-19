export class Euros {
  constructor(private readonly _cents: number) {}

  value(): string {
    return `${(this._cents / 100).toFixed(2).replace('.', ',')}\u00a0€`;
  }
}

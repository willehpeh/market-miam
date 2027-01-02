export class Cadence {
  static readonly weekly = new Cadence(1);

  constructor(private readonly weeks: number) {}

  label(): string {
    return this.weeks === 1 ? 'chaque semaine' : `toutes les ${this.weeks} semaines`;
  }
}

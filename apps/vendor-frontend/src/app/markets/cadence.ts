export class Cadence {
  constructor(private readonly weeks: number) {}

  label(): string {
    return this.weeks === 1 ? 'chaque semaine' : `toutes les ${this.weeks} semaines`;
  }
}

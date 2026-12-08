export class VatRate {
  private constructor(private readonly points: number) {}

  static fromBasisPoints(points: number): VatRate {
    return new VatRate(points);
  }

  basisPoints(): number {
    return this.points;
  }
}

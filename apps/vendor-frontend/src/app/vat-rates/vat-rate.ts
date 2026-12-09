export class VatRate {
  private constructor(private readonly points: number) {}

  static fromBasisPoints(points: number): VatRate {
    return new VatRate(points);
  }

  static parse(percentage: string): VatRate | undefined {
    if (!/^\d{1,2}(,\d)?$/.test(percentage.trim())) {
      return undefined;
    }
    const points = Math.round(Number(percentage.trim().replace(',', '.')) * 100);
    return points <= 2000 ? new VatRate(points) : undefined;
  }

  basisPoints(): number {
    return this.points;
  }

  label(): string {
    return `${ String(this.points / 100).replace('.', ',') } %`;
  }
}

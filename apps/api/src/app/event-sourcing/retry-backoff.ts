export class RetryBackoff {
  after(failures: number): number {
    return Math.min(1000 * 2 ** (failures - 1), 30_000);
  }
}

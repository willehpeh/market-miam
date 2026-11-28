export class RetryBackoff {
  private readonly firstWaitMs = 1000;
  private readonly longestWaitMs = 30_000;

  after(failures: number): number {
    return Math.min(this.firstWaitMs * 2 ** (failures - 1), this.longestWaitMs);
  }
}

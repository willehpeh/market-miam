export class RetryBackoff {
  after(failures: number): number {
    return 1000 * 2 ** (failures - 1);
  }
}

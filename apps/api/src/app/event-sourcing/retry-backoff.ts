export class RetryBackoff {
  after(failures: number): number {
    return 1000;
  }
}

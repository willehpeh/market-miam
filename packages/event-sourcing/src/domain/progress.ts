export class Progress {
  constructor(
    private readonly head: number,
    private readonly positions: ReadonlyMap<string, number>,
  ) {}

  isBehind(subscription: string): boolean {
    return (this.positions.get(subscription) ?? 0) < this.head;
  }
}

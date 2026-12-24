import { Checkpoint } from '@market-miam/event-sourcing';

export class SpyCheckpoint implements Checkpoint {
  private readonly advancedTo: number[] = [];

  constructor(private readonly checkpoint: Checkpoint) {}

  read(): Promise<number> {
    return this.checkpoint.read();
  }

  async advance(from: number, to: number): Promise<void> {
    await this.checkpoint.advance(from, to);
    this.advancedTo.push(to);
  }

  reset(): Promise<void> {
    return this.checkpoint.reset();
  }

  advances(): number[] {
    return [...this.advancedTo];
  }
}

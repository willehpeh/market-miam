import { Checkpoint } from '@market-miam/event-sourcing';

export class StubCheckpoint implements Checkpoint {
  constructor(private readonly refusal: (from: number) => Error) {}

  read(): Promise<number> {
    return Promise.resolve(0);
  }

  advance(from: number): Promise<void> {
    return Promise.reject(this.refusal(from));
  }

  reset(): Promise<void> {
    return Promise.resolve();
  }
}

import { Progress } from './progress';
import { Checkpoint } from './checkpoint';
import { Checkpoints } from './checkpoints';
import { Events } from '../event-store/events';
import { InMemoryCheckpoint } from './in-memory.checkpoint';

export class InMemoryCheckpoints implements Checkpoints {
  private readonly checkpoints = new Map<string, InMemoryCheckpoint>();

  constructor(private readonly events: Events) {}

  named(name: string): Checkpoint {
    const checkpoint = this.checkpoints.get(name) ?? new InMemoryCheckpoint(name);
    this.checkpoints.set(name, checkpoint);
    return checkpoint;
  }

  async progress(): Promise<Progress> {
    const positions = new Map<string, number>();
    for (const [name, checkpoint] of this.checkpoints) {
      positions.set(name, await checkpoint.read());
    }
    return new Progress(await this.events.head(), positions);
  }
}

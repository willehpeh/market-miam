import { Progress } from '../../domain/progress';
import { Checkpoint } from '../../ports/checkpoint';
import { Checkpoints } from '../../ports/checkpoints';
import { Events } from '../../ports/events';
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

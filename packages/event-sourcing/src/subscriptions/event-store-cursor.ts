import { Checkpoint } from './checkpoint';
import { Events } from '../event-store/events';
import { StoredEvent } from '../event-store/stored-event';

const BATCH_SIZE = 100;

export type AdvanceCheckpoint = () => Promise<void>;
export type Deliver = (event: StoredEvent, advance: AdvanceCheckpoint) => Promise<void>;

export class EventStoreCursor {
  constructor(
    private readonly events: Events,
    private readonly checkpoint: Checkpoint,
  ) {}

  // The advance handed over is compare-and-set from the position this loop last saw
  // (ADR 0036): if a concurrent writer — another instance, or a rebuild's
  // reset — moved the checkpoint since, the conflict aborts the delivery,
  // this batch's remaining (possibly stale) events never land, and the retry
  // re-reads the checkpoint wherever it actually is.
  async deliverEach(eventTypes: string[], deliver: Deliver): Promise<void> {
    let batch: StoredEvent[];
    do {
      let checkpointed = await this.checkpoint.read();
      let read = checkpointed;
      batch = await this.events.loadFrom(checkpointed, BATCH_SIZE);
      for (const event of batch) {
        if (eventTypes.includes(event.type)) {
          await this.pass(checkpointed, read);
          const seen = read;
          await deliver(event, () => this.checkpoint.advance(seen, event.globalPosition));
          checkpointed = event.globalPosition;
        }
        read = event.globalPosition;
      }
      await this.pass(checkpointed, read);
    } while (batch.length === BATCH_SIZE);
  }

  rewind(): Promise<void> {
    return this.checkpoint.reset();
  }

  // Checkpoint before head: both only advance, so reading the consumer's
  // position first cannot make it look ahead of a log read later.
  async lag(): Promise<number> {
    const position = await this.checkpoint.read();
    return (await this.events.head()) - position;
  }

  private async pass(checkpointed: number, read: number): Promise<void> {
    if (read > checkpointed) {
      await this.checkpoint.advance(checkpointed, read);
    }
  }
}

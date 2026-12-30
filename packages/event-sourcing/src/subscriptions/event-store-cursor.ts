import { Checkpoint } from './checkpoint';
import { EventPage } from '../event-store/event-page';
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
    let from: number;
    let page: EventPage;
    do {
      from = await this.checkpoint.read();
      page = await this.events.page(eventTypes, from, BATCH_SIZE);
      let checkpointed = from;
      for (const event of page.events) {
        const seen = checkpointed;
        await deliver(event, () => this.checkpoint.advance(seen, event.globalPosition));
        checkpointed = event.globalPosition;
      }
      await this.pass(checkpointed, page.readTo);
    } while (page.readTo > from);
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

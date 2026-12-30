import { randomUUID } from 'node:crypto';
import { Observable, Subject } from 'rxjs';
import { ConcurrencyError } from './concurrency.error';
import { DomainEvent } from './domain-event';
import { Poke } from '../subscriptions/poke';
import { EventPage } from './event-page';
import { Events } from './events';
import { EventStore } from './event-store';
import { StoredEvent } from './stored-event';
import { EventStoreUnreachableError } from './event-store-unreachable.error';
import { NoEventAtPositionError } from './no-event-at-position.error';

export class InMemoryEventStore implements EventStore, Events {

  // One log is the sole source of ordering: positions are assigned from the
  // log's state at insertion, so array order and globalPosition order cannot
  // diverge no matter how seedWith and append interleave.
  private readonly log: StoredEvent[] = [];
  // References into `log` for events stored via append() — an assertion
  // affordance for specs (newEvents/lastEvent), never a source of ordering.
  private readonly appended: StoredEvent[] = [];
  // Mirrors PostgresNotifications' poke stream: a poke for each type in an append, so
  // subscriptions get read-after-write latency instead of waiting for the timer.
  private readonly pokes = new Subject<Poke>();
  private reachable = true;
  private loadsAnsweredTogether: (() => void)[] = [];
  private loadsToAnswerTogether = 0;

  append(streamId: string, events: DomainEvent[], expectedStreamPosition: number, metadata?: Record<string, unknown>): Promise<void> {
    const streamLength = this.streamOf(streamId).length;
    if (streamLength !== expectedStreamPosition) {
      return Promise.reject(new ConcurrencyError(expectedStreamPosition, streamLength));
    }

    this.appended.push(...events.map(event => this.store(event, streamId, metadata)));
    new Set(events.map(event => event.type)).forEach(type => this.pokes.next(Poke.forType(type)));
    return Promise.resolve();
  }

  notifications(): Observable<Poke> {
    return this.pokes.asObservable();
  }

  async load(streamId: string): Promise<StoredEvent[]> {
    await this.inTurnWithTheOthers();
    return this.read(() => this.streamOf(streamId));
  }

  answerLoadsTogether(count: number): void {
    this.loadsToAnswerTogether = count;
  }

  goUnreachable(): void {
    this.reachable = false;
  }

  comeBack(): void {
    this.reachable = true;
  }

  seedWith(streamId: string, events: DomainEvent[], metadata?: Record<string, unknown>): void {
    events.forEach(event => this.store(event, streamId, metadata));
  }

  private store(event: DomainEvent, streamId: string, metadata?: Record<string, unknown>): StoredEvent {
    const stored: StoredEvent = {
      id: randomUUID(),
      streamId,
      ...event,
      ...metadata ? { metadata } : {},
      streamPosition: this.streamOf(streamId).length + 1,
      globalPosition: this.log.length + 1,
      timestamp: Date.now(),
    };
    this.log.push(stored);
    return stored;
  }

  private streamOf(streamId: string): StoredEvent[] {
    return this.log.filter(e => e.streamId === streamId);
  }

  newEvents(): StoredEvent[] {
    return [...this.appended];
  }

  lastEvent(): StoredEvent {
    return this.appended[this.appended.length - 1];
  }

  loadFrom(globalPosition: number, limit: number): Promise<StoredEvent[]> {
    return this.read(() =>
      this.log
        .filter(event => event.globalPosition > globalPosition)
        .slice(0, limit),
    );
  }

  async at(position: number): Promise<StoredEvent> {
    const found = await this.read(() => this.log.find(event => event.globalPosition === position));
    if (!found) {
      throw new NoEventAtPositionError(position);
    }
    return found;
  }

  page(eventTypes: string[], after: number, limit: number): Promise<EventPage> {
    return this.read(() => {
      const read = this.log.filter(event => event.globalPosition > after).slice(0, limit);
      return new EventPage(read.filter(event => eventTypes.includes(event.type)), read.at(-1)?.globalPosition ?? after);
    });
  }

  head(): Promise<number> {
    return this.read(() => this.log.length === 0 ? 0 : this.log[this.log.length - 1].globalPosition);
  }

  private inTurnWithTheOthers(): Promise<void> {
    if (this.loadsToAnswerTogether === 0) {
      return Promise.resolve();
    }
    return new Promise((answer) => {
      this.loadsAnsweredTogether.push(answer);
      if (this.loadsAnsweredTogether.length === this.loadsToAnswerTogether) {
        this.loadsAnsweredTogether.forEach((waiting) => waiting());
        this.loadsAnsweredTogether = [];
        this.loadsToAnswerTogether = 0;
      }
    });
  }

  private read<T>(answer: () => T): Promise<T> {
    return this.reachable ? Promise.resolve(answer()) : Promise.reject(new EventStoreUnreachableError());
  }

}

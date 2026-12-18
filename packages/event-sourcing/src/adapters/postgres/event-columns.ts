import { randomUUID } from 'node:crypto';
import { DomainEvent } from '../../domain/domain-event';

export class EventColumns {
  static readonly UNNESTED = `unnest($1::uuid[], $2::integer[], $3::text[], $4::jsonb[], $5::integer[])
                WITH ORDINALITY AS e(id, stream_position, event_type, payload, version, ord)`;

  constructor(
    private readonly events: DomainEvent[],
    private readonly lastStreamPosition: number,
  ) {}

  parameters(): [string[], number[], string[], string[], number[]] {
    return [
      this.events.map(() => randomUUID()),
      this.events.map((_, index) => this.lastStreamPosition + index + 1),
      this.events.map((event) => event.type),
      this.events.map((event) => JSON.stringify(event.payload)),
      this.events.map((event) => event.version),
    ];
  }
}

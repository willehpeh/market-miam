import { DomainEvent } from './domain-event';
import { EventHandlerMap, HandlerFor } from './event-handler-map';
import { StoredEvent } from './stored-event';
import { EventHandler } from '../ports/event-handler';

export class EventHandlers<E extends DomainEvent = DomainEvent> implements EventHandler {
  constructor(private readonly _handlers: EventHandlerMap<E>) {}

  eventTypes(): string[] {
    return Object.keys(this._handlers);
  }

  // Which map entry a runtime event selects is a fact the compiler cannot check, so the
  // per-event handler types widen back to the plain envelope here — and only here. Safe
  // because subscriptions filter on eventTypes() before dispatching.
  handle(event: StoredEvent): Promise<void> {
    const handler = this._handlers[event.type as E['type']] as HandlerFor;
    return handler(event);
  }
}

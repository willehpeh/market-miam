import { DomainEvent, EventOfType } from '../event-store/domain-event';
import { StoredEvent } from '../event-store/stored-event';

export type HandlerFor<E extends DomainEvent = DomainEvent> = (event: StoredEvent<E>) => Promise<void>;

export type EventHandlerMap<T extends DomainEvent = DomainEvent> = {
  [K in T['type']]: HandlerFor<EventOfType<T, K>>;
};

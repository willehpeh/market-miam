import { EventHandler, Projection } from '@market-miam/event-sourcing';

export const asProjection = (handler: EventHandler): Projection => ({
  eventTypes: () => handler.eventTypes(),
  handle: (event) => handler.handle(event),
  reset: () => Promise.resolve(),
});

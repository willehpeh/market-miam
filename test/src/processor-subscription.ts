import { DateClock } from '@market-miam/common';
import { Checkpoint, Events, InMemoryFailedEvents, Outages, Processor, ProcessorSubscription, Tries, UnitOfWork } from '@market-miam/event-sourcing';

export const processorSubscription = (events: Events, processor: Processor, checkpoint: Checkpoint, unitOfWork?: UnitOfWork): ProcessorSubscription =>
  new ProcessorSubscription(events, processor, checkpoint, {
    unitOfWork,
    tries: Tries.upTo(7, { processor: 'processor-under-test', outages: Outages.of(), clock: new DateClock() }),
    failedEvents: new InMemoryFailedEvents(),
  });

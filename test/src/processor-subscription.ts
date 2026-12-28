import { DateClock } from '@market-miam/common';
import { Checkpoint, CommandGateway, Events, InMemoryFailedEvents, Outages, Processor, UnconvertedProcessor, ProcessorSubscription, Tries, UnitOfWork } from '@market-miam/event-sourcing';

export const processorSubscription = (events: Events, processor: Processor | UnconvertedProcessor, checkpoint: Checkpoint, { unitOfWork, commands }: { unitOfWork?: UnitOfWork; commands?: CommandGateway } = {}): ProcessorSubscription =>
  new ProcessorSubscription(events, processor, checkpoint, {
    unitOfWork,
    commands,
    tries: Tries.upTo(7, { processor: 'processor-under-test', outages: Outages.of(), clock: new DateClock() }),
    failedEvents: new InMemoryFailedEvents(),
  });

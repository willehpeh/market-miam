import { FakeCommandGateway } from './fake-command-gateway';
import { DateClock } from '@market-miam/common';
import { Checkpoint, CommandGateway, EventHandler, Events, InMemoryFailedEvents, Outages, Processor, ProcessorSubscription, Tries, UnitOfWork } from '@market-miam/event-sourcing';

export const processorSubscription = (events: Events, processor: Processor, checkpoint: Checkpoint, { unitOfWork, commands = new FakeCommandGateway() }: { unitOfWork?: UnitOfWork; commands?: CommandGateway } = {}): ProcessorSubscription =>
  new ProcessorSubscription(events, processor, checkpoint, {
    unitOfWork,
    commands,
    name: 'processor-under-test',
      tries: Tries.upTo(7, { outages: Outages.of(), clock: new DateClock() }),
    failedEvents: new InMemoryFailedEvents(),
  });

export const answeringNoCommands = (handler: EventHandler): Processor => ({
  eventTypes: () => handler.eventTypes(),
  process: async (event) => {
    await handler.handle(event);
    return [];
  },
});

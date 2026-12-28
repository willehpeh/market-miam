import { Command } from '@nestjs/cqrs';
import { CheckpointedProcessor, Processor, StoredEvent } from '@market-miam/event-sourcing';
import { vendorIdFrom } from '@market-miam/shared-kernel';
import { OpenStorefront } from '../open-storefront';

@CheckpointedProcessor('opens-storefronts')
export class OpensStorefronts implements Processor {
  process(event: StoredEvent): Promise<Command<unknown>[]> {
    return Promise.resolve([new OpenStorefront(vendorIdFrom(event))]);
  }

  eventTypes(): string[] {
    return ['VendorRegistered'];
  }
}

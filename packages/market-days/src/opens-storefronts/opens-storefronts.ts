import { CheckpointedProcessor, CommandGateway, EventHandlers, UnconvertedProcessor, StoredEvent } from '@market-miam/event-sourcing';
import { vendorIdFrom } from '@market-miam/shared-kernel';
import { VendorRegistered } from '@market-miam/vendors-published-language';
import { OpenStorefront } from '../open-storefront';

@CheckpointedProcessor('opens-storefronts')
export class OpensStorefronts implements UnconvertedProcessor {
  private readonly handlers = new EventHandlers<VendorRegistered>({
    VendorRegistered: (event) => this.commands.execute(new OpenStorefront(vendorIdFrom(event))),
  });

  constructor(private readonly commands: CommandGateway) {}

  handle(event: StoredEvent): Promise<void> {
    return this.handlers.handle(event);
  }

  eventTypes(): string[] {
    return this.handlers.eventTypes();
  }
}

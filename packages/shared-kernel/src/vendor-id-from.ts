import { EventMetadata, StoredEvent } from '@market-miam/event-sourcing';
import { VENDOR_ID_METADATA_KEY } from './vendor-metadata';

// Every writer stamps vendorId (VendorScopedEvents.save); an event reaching a projection
// without it is a wiring bug, surfaced here as a diagnosis rather than downstream as an
// "undefined" map key or a NOT NULL violation.
export function vendorIdFrom(event: Pick<StoredEvent, 'type' | 'metadata'>): string {
  const vendorId = new EventMetadata(event.metadata).text(VENDOR_ID_METADATA_KEY);
  if (vendorId === undefined) {
    throw new Error(`${event.type} event carries no ${VENDOR_ID_METADATA_KEY} metadata`);
  }
  return vendorId;
}

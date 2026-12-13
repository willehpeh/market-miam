import { InMemoryEventStore } from '@market-miam/event-sourcing';
import { EditStorefrontInformationHandler, StorefrontNotOpenError, Storefronts } from '@market-miam/market-days';
import { EmptyValueError } from '@market-miam/common';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { TestEditStorefrontInformation } from './test-data';
import { clockAt } from '../../clock-at';

describe('Edit Storefront Information', () => {
  let store: InMemoryEventStore;
  let storefronts: Storefronts;
  let handler: EditStorefrontInformationHandler;

  beforeEach(() => {
    store = new InMemoryEventStore();
    storefronts = new Storefronts(new VendorScopedEvents(store));
    handler = new EditStorefrontInformationHandler(storefronts, clockAt('2026-12-13', '2026-12-13T10:00:00.000Z'));
  });

  it('rejects editing a storefront that has not been opened', async () => {
    await expect(handler.execute(TestEditStorefrontInformation.valid())).rejects.toThrow(StorefrontNotOpenError);
  });

  it('should set storefront information when none was set previously', async () => {
    openStorefront();
    const command = TestEditStorefrontInformation.valid();
    await handler.execute(command);

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        type: 'StorefrontInformationEdited',
        payload: {
          name: command.name,
          description: command.description,
          phone: command.phone,
          editedAt: '2026-12-13T10:00:00.000Z',
        }
      })
    ]);
  });

  it('records when the information was edited', async () => {
    openStorefront();

    await handler.execute(TestEditStorefrontInformation.valid());

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ payload: expect.objectContaining({ editedAt: '2026-12-13T10:00:00.000Z' }) }),
    ]);
  });

  // A re-statement, not a change: the same stance setCoverPhoto and the carte-price toggles
  // take. The form is saved whole, so saving it untouched must not append a second copy of
  // the vendor's name and phone to the log — PII, sealed and decrypted on every rehydrate.
  it('raises nothing when the information is unchanged', async () => {
    openStorefront();
    await handler.execute(TestEditStorefrontInformation.valid());

    await handler.execute(TestEditStorefrontInformation.valid());

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ type: 'StorefrontInformationEdited' }),
    ]);
  });

  it('allows an absent phone number', async () => {
    openStorefront();
    const command = TestEditStorefrontInformation.with({ phone: '' });
    await handler.execute(command);

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        type: 'StorefrontInformationEdited',
        payload: {
          name: command.name,
          description: command.description,
          phone: '',
          editedAt: '2026-12-13T10:00:00.000Z',
        }
      })
    ]);
  });

  it('should prevent an empty name', async () => {
    const command = TestEditStorefrontInformation.with({ name: '' });
    await expect(handler.execute(command)).rejects.toThrow(EmptyValueError);
  });

  it('should trim name and description whitespace', async () => {
    openStorefront();
    const command = TestEditStorefrontInformation.with({
      name: '  Thai Fried Chicken  ',
      description: '  Better than KFC  '
    });
    await handler.execute(command);

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        type: 'StorefrontInformationEdited',
        payload: {
          name: 'Thai Fried Chicken',
          description: 'Better than KFC',
          phone: command.phone,
          editedAt: '2026-12-13T10:00:00.000Z',
        }
      })
    ]);
  });

  function openStorefront() {
    store.seedWith('storefront-vendor-id', [{ type: 'StorefrontOpened', payload: { vendorId: 'vendor-id' }, version: 1 }], { vendorId: 'vendor-id' });
  }
});

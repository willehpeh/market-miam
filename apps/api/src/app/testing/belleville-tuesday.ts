import { INestApplication } from '@nestjs/common';
import { Subscriptions } from '../event-sourcing/subscriptions';
import { VendorApi } from './vendor-api';

export const TUESDAY = '2026-06-23';

export const bourguignon = {
  itemId: 'item-1',
  name: 'Bœuf bourguignon',
  description: 'Mijoté maison',
  price: 1300,
  imageReference: 'v1/vendors/acme-bakery/dishes/item-1',
  allergens: [],
};

export const pizza = {
  itemId: 'item-2',
  name: 'Pizza',
  description: 'Au feu de bois',
  imageReference: 'v1/vendors/acme-bakery/dishes/item-2',
  allergens: ['gluten', 'milk'],
  variants: [
    { name: 'Margherita', description: '', price: 900 },
    { name: 'Pepperoni', description: 'épicée', price: 1200 },
  ],
};

export const tuesdays = {
  scheduleId: 'schedule-1',
  startDate: TUESDAY,
  market: {
    id: 'market-1',
    name: 'Marché de Belleville',
    streetAddress: 'Boulevard de Belleville',
    codePostal: '75011',
    town: 'Paris',
    pitch: 'B12',
  },
  days: [{ day: 'TUE', startTime: '07:00', endTime: '14:30' }],
  frequency: { weeks: 1 },
};

export class BellevilleTuesday {
  constructor(
    private readonly app: INestApplication,
    private readonly vendor: VendorApi,
  ) {}

  async plan(): Promise<void> {
    await this.vendor.addItem(bourguignon).expect(201);
    await this.vendor.addItem(pizza).expect(201);
    await this.vendor.registerSchedule(tuesdays).expect(201);
    await this.vendor.setMenu('market-1', TUESDAY, [bourguignon.itemId, pizza.itemId]).expect(200);
    await this.app.get(Subscriptions).drain();
  }
}

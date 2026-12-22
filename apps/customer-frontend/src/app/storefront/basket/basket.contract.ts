import { describe, expect, it } from 'vitest';
import { PublishedCustomerStorefront } from '../customer-storefront';
import { BasketFacade } from './basket.facade';

export const CHEZ_MARIE_LIVE_AT_BELLEVILLE: PublishedCustomerStorefront = {
  status: 'published',
  editeur: {
    legalName: 'Marie Dupont',
    address: '12 rue des Lilas, 75011 Paris',
    siret: '73282932000074',
    contactEmail: 'contact@chezmarie.fr',
    phone: '01 23 45 67 89',
    publicationDirector: 'Marie Dupont',
    vatRegime: 'franchise',
    vatNumber: null,
    company: null,
    mediator: { name: 'CM2C', url: 'https://www.cm2c.net' },
  },
  name: 'Chez Marie',
  description: '',
  phone: '',
  coverPhoto: null,
  cartePricesVisible: true,
  items: [],
  upcomingMarkets: [
    {
      marketId: 'belleville',
      date: '2026-06-23',
      weekday: 'TUE',
      marketName: 'Marché de Belleville',
      startTime: '07:00',
      endTime: '14:30',
      town: 'Paris',
      cancelled: false,
      inProgress: true,
      items: [
        { itemId: 'bourguignon', name: 'Bœuf bourguignon', description: '', price: 1300, imageReference: '', allergens: null },
        { itemId: 'tatin', name: 'Tarte tatin', description: '', price: 650, imageReference: '', allergens: null },
        {
          itemId: 'pizza',
          name: 'Pizza',
          description: '',
          variants: [
            { id: 'margherita-id', name: 'Margherita', description: '', price: 900 },
            { id: 'pepperoni-id', name: 'Pepperoni', description: '', price: 1200 },
          ],
          imageReference: '',
          allergens: null,
        },
      ],
      soldOutItemIds: [],
      soldOutVariantIds: {},
    },
  ],
};

interface HoldsACustomerName {
  customerName(): string;
  nameCustomer(name: string): void;
}

export interface BasketUnderTest {
  basket: BasketFacade;
  ordersStop(): void;
  menuChangesTo(storefront: PublishedCustomerStorefront): void;
}

export const withoutBourguignon = (storefront: PublishedCustomerStorefront): PublishedCustomerStorefront => ({
  ...storefront,
  upcomingMarkets: storefront.upcomingMarkets.map((market) => ({
    ...market,
    items: market.items.filter((item) => item.itemId !== 'bourguignon'),
  })),
});

export function basketContract(name: string, create: (storefront: PublishedCustomerStorefront) => BasketUnderTest): void {
  describe(`Basket facade contract: ${name}`, () => {
    it('holds nothing at first', () => {
      const { basket } = create(CHEZ_MARIE_LIVE_AT_BELLEVILLE);

      expect(basket.dishCount()).toBe(0);
      expect(basket.total().label()).toBe('0,00 €');
    });

    it('holds the first name the customer gives', () => {
      const basket = create(CHEZ_MARIE_LIVE_AT_BELLEVILLE).basket as BasketFacade & HoldsACustomerName;

      basket.nameCustomer('Léa');

      expect(basket.customerName()).toBe('Léa');
    });

    it('counts the dishes added', () => {
      const { basket } = create(CHEZ_MARIE_LIVE_AT_BELLEVILLE);

      basket.add({ itemId: 'bourguignon', quantity: 2 });
      basket.add({ itemId: 'tatin', quantity: 1 });

      expect(basket.dishCount()).toBe(3);
    });

    it('counts only the dishes it can price', () => {
      const { basket } = create(CHEZ_MARIE_LIVE_AT_BELLEVILLE);

      basket.add({ itemId: 'bourguignon', quantity: 2 });
      basket.add({ itemId: 'not-on-the-menu', quantity: 1 });

      expect(basket.dishCount()).toBe(2);
    });

    it('leaves a dish that has sold out out of the count', () => {
      const { basket, menuChangesTo } = create(CHEZ_MARIE_LIVE_AT_BELLEVILLE);
      basket.add({ itemId: 'bourguignon', quantity: 2 });
      basket.add({ itemId: 'tatin', quantity: 1 });

      menuChangesTo({
        ...CHEZ_MARIE_LIVE_AT_BELLEVILLE,
        upcomingMarkets: CHEZ_MARIE_LIVE_AT_BELLEVILLE.upcomingMarkets.map((market) => ({ ...market, soldOutItemIds: ['bourguignon'] })),
      });

      expect(basket.dishCount()).toBe(1);
    });

    it("prices the dishes added from the featured market's menu", () => {
      const { basket } = create(CHEZ_MARIE_LIVE_AT_BELLEVILLE);

      basket.add({ itemId: 'bourguignon', quantity: 2 });
      basket.add({ itemId: 'tatin', quantity: 1 });

      expect(basket.total().label()).toBe('32,50 €');
    });

    it("lists the dishes added, priced from the featured market's menu", () => {
      const { basket } = create(CHEZ_MARIE_LIVE_AT_BELLEVILLE);

      basket.add({ itemId: 'bourguignon', quantity: 2 });
      basket.add({ itemId: 'tatin', quantity: 1 });

      expect(basket.lines().map((line) => [line.name, line.unitPrice.label(), line.price().label()])).toEqual([
        ['Bœuf bourguignon', '13,00 €', '26,00 €'],
        ['Tarte tatin', '6,50 €', '6,50 €'],
      ]);
    });

    it("prices a format's line at its format's price", () => {
      const { basket } = create(CHEZ_MARIE_LIVE_AT_BELLEVILLE);

      basket.add({ itemId: 'pizza', quantity: 2, variantId: 'pepperoni-id' });

      expect(basket.lines().map((line) => [line.name, line.unitPrice.label(), line.price().label()])).toEqual([
        ['Pizza · Pepperoni', '12,00 €', '24,00 €'],
      ]);
    });

    it("names a format's line after the format's current name, found by its ID", () => {
      const { basket, menuChangesTo } = create(CHEZ_MARIE_LIVE_AT_BELLEVILLE);
      basket.add({ itemId: 'pizza', quantity: 1, variantId: 'margherita-id' });

      menuChangesTo({
        ...CHEZ_MARIE_LIVE_AT_BELLEVILLE,
        upcomingMarkets: CHEZ_MARIE_LIVE_AT_BELLEVILLE.upcomingMarkets.map((market) => ({
          ...market,
          items: market.items.map((item) => ({
            ...item,
            variants: item.variants?.map((variant) => (variant.id === 'margherita-id' ? { ...variant, name: 'Napolitaine' } : variant)),
          })),
        })),
      });

      expect(basket.lines().map((line) => [line.name, line.quantity])).toEqual([['Pizza · Napolitaine', 1]]);
    });

    it('makes one line of the same dish added twice', () => {
      const { basket } = create(CHEZ_MARIE_LIVE_AT_BELLEVILLE);

      basket.add({ itemId: 'bourguignon', quantity: 2 });
      basket.add({ itemId: 'bourguignon', quantity: 1 });

      expect(basket.lines().map((line) => [line.name, line.quantity, line.price().label()])).toEqual([
        ['Bœuf bourguignon', 3, '39,00 €'],
      ]);
    });

    it('makes a line of each format of a dish', () => {
      const { basket } = create(CHEZ_MARIE_LIVE_AT_BELLEVILLE);

      basket.add({ itemId: 'pizza', quantity: 1, variantId: 'margherita-id' });
      basket.add({ itemId: 'pizza', quantity: 2, variantId: 'pepperoni-id' });

      expect(basket.lines().map((line) => [line.name, line.quantity])).toEqual([
        ['Pizza · Margherita', 1],
        ['Pizza · Pepperoni', 2],
      ]);
    });

    it('changes a line to the quantity given', () => {
      const { basket } = create(CHEZ_MARIE_LIVE_AT_BELLEVILLE);
      basket.add({ itemId: 'bourguignon', quantity: 2 });

      basket.change({ itemId: 'bourguignon', quantity: 5 });

      expect(basket.lines().map((line) => [line.name, line.quantity, line.price().label()])).toEqual([
        ['Bœuf bourguignon', 5, '65,00 €'],
      ]);
    });

    it('changes only the line of the format given', () => {
      const { basket } = create(CHEZ_MARIE_LIVE_AT_BELLEVILLE);
      basket.add({ itemId: 'pizza', quantity: 1, variantId: 'margherita-id' });
      basket.add({ itemId: 'pizza', quantity: 2, variantId: 'pepperoni-id' });

      basket.change({ itemId: 'pizza', quantity: 3, variantId: 'pepperoni-id' });

      expect(basket.lines().map((line) => [line.name, line.quantity])).toEqual([
        ['Pizza · Margherita', 1],
        ['Pizza · Pepperoni', 3],
      ]);
    });

    it('removes a line changed to none', () => {
      const { basket } = create(CHEZ_MARIE_LIVE_AT_BELLEVILLE);
      basket.add({ itemId: 'bourguignon', quantity: 2 });
      basket.add({ itemId: 'tatin', quantity: 1 });

      basket.change({ itemId: 'tatin', quantity: 0 });

      expect(basket.lines().map((line) => line.name)).toEqual(['Bœuf bourguignon']);
    });

    it('takes out a line the menu no longer offers, and says so', () => {
      const { basket, menuChangesTo } = create(CHEZ_MARIE_LIVE_AT_BELLEVILLE);
      basket.add({ itemId: 'bourguignon', quantity: 2 });
      basket.add({ itemId: 'tatin', quantity: 1 });

      menuChangesTo(withoutBourguignon(CHEZ_MARIE_LIVE_AT_BELLEVILLE));

      expect(basket.dishCount()).toBe(1);
      expect(basket.withdrawn()).toBe(true);
    });

    it.each<[string, (basket: BasketFacade) => void]>([
      ['a dish is added', (basket) => basket.add({ itemId: 'tatin', quantity: 1 })],
      ['a line changes', (basket) => basket.change({ itemId: 'tatin', quantity: 3 })],
    ])('no longer says a line was taken out once %s', (_, changeTheBasket) => {
      const { basket, menuChangesTo } = create(CHEZ_MARIE_LIVE_AT_BELLEVILLE);
      basket.add({ itemId: 'bourguignon', quantity: 2 });
      basket.add({ itemId: 'tatin', quantity: 1 });
      menuChangesTo(withoutBourguignon(CHEZ_MARIE_LIVE_AT_BELLEVILLE));

      changeTheBasket(basket);

      expect(basket.withdrawn()).toBe(false);
    });

    it('marks a line sold out once its dish sells out', () => {
      const { basket, menuChangesTo } = create(CHEZ_MARIE_LIVE_AT_BELLEVILLE);
      basket.add({ itemId: 'bourguignon', quantity: 1 });

      menuChangesTo({
        ...CHEZ_MARIE_LIVE_AT_BELLEVILLE,
        upcomingMarkets: CHEZ_MARIE_LIVE_AT_BELLEVILLE.upcomingMarkets.map((market) => ({ ...market, soldOutItemIds: ['bourguignon'] })),
      });

      expect(basket.lines().map((line) => [line.name, line.soldOut])).toEqual([['Bœuf bourguignon', true]]);
    });

    it("marks a line sold out once its variant sells out, the dish's other variants' lines on sale", () => {
      const { basket, menuChangesTo } = create(CHEZ_MARIE_LIVE_AT_BELLEVILLE);
      basket.add({ itemId: 'pizza', variantId: 'margherita-id', quantity: 1 });
      basket.add({ itemId: 'pizza', variantId: 'pepperoni-id', quantity: 1 });

      menuChangesTo({
        ...CHEZ_MARIE_LIVE_AT_BELLEVILLE,
        upcomingMarkets: CHEZ_MARIE_LIVE_AT_BELLEVILLE.upcomingMarkets.map((market) => ({ ...market, soldOutVariantIds: { pizza: ['margherita-id'] } })),
      });

      expect(basket.lines().map((line) => [line.name, line.soldOut])).toEqual([
        ['Pizza · Margherita', true],
        ['Pizza · Pepperoni', false],
      ]);
    });

    it('empties once orders stop', () => {
      const { basket, ordersStop } = create(CHEZ_MARIE_LIVE_AT_BELLEVILLE);
      basket.add({ itemId: 'bourguignon', quantity: 2 });

      ordersStop();

      expect(basket.dishCount()).toBe(0);
      expect(basket.total().label()).toBe('0,00 €');
    });

    it('no longer says a line was taken out once orders stop', () => {
      const { basket, menuChangesTo, ordersStop } = create(CHEZ_MARIE_LIVE_AT_BELLEVILLE);
      basket.add({ itemId: 'bourguignon', quantity: 2 });
      basket.add({ itemId: 'tatin', quantity: 1 });
      menuChangesTo(withoutBourguignon(CHEZ_MARIE_LIVE_AT_BELLEVILLE));

      ordersStop();

      expect(basket.withdrawn()).toBe(false);
    });

    it('says it was emptied once orders stop', () => {
      const { basket, ordersStop } = create(CHEZ_MARIE_LIVE_AT_BELLEVILLE);
      basket.add({ itemId: 'bourguignon', quantity: 2 });

      ordersStop();

      expect(basket.emptied()).toBe(true);
    });

    it('says nothing of being emptied when it held nothing', () => {
      const { basket, ordersStop } = create(CHEZ_MARIE_LIVE_AT_BELLEVILLE);

      ordersStop();

      expect(basket.emptied()).toBe(false);
    });

    it('empties once ordered', () => {
      const { basket } = create(CHEZ_MARIE_LIVE_AT_BELLEVILLE);
      basket.add({ itemId: 'bourguignon', quantity: 2 });

      basket.ordered();

      expect(basket.dishCount()).toBe(0);
    });

    it('no longer says it was emptied once ordered', () => {
      const { basket, ordersStop } = create(CHEZ_MARIE_LIVE_AT_BELLEVILLE);
      basket.add({ itemId: 'bourguignon', quantity: 2 });
      ordersStop();
      basket.add({ itemId: 'bourguignon', quantity: 1 });

      basket.ordered();

      expect(basket.emptied()).toBe(false);
    });

    it('no longer says a line was taken out once ordered', () => {
      const { basket, menuChangesTo } = create(CHEZ_MARIE_LIVE_AT_BELLEVILLE);
      basket.add({ itemId: 'bourguignon', quantity: 2 });
      basket.add({ itemId: 'tatin', quantity: 1 });
      menuChangesTo(withoutBourguignon(CHEZ_MARIE_LIVE_AT_BELLEVILLE));

      basket.ordered();

      expect(basket.withdrawn()).toBe(false);
    });
  });
}

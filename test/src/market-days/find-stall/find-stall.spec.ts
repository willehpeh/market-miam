import {
  FindStall,
  FindStallHandler,
  InMemoryMarketScheduleViews,
  InMemoryVendorStorefrontViews,
} from '@market-miam/market-days';

describe('Find Stall', () => {
  let storefronts: InMemoryVendorStorefrontViews;
  let schedules: InMemoryMarketScheduleViews;

  beforeEach(async () => {
    storefronts = new InMemoryVendorStorefrontViews();
    schedules = new InMemoryMarketScheduleViews();
    await storefronts.open('vendor-id');
    await storefronts.editInformation('vendor-id', { name: 'Chez Marie', description: '', phone: '' });
    await schedules.recordSchedule({
      scheduleId: 'schedule-1',
      marketId: 'belleville',
      market: { name: 'Marché de Belleville', codePostal: '75011', town: 'Paris' },
      startDate: '2026-11-03',
      days: [{ day: 'TUE', startTime: '08:00', endTime: '14:00' }],
      frequency: { weeks: 1 },
    }, 'vendor-id');
  });

  const findStall = () =>
    new FindStallHandler(storefronts, schedules).execute(new FindStall('vendor-id', 'belleville'));

  it('answers the stall by its storefront’s name, at its market', async () => {
    expect(await findStall()).toEqual({ name: 'Chez Marie', market: 'Marché de Belleville' });
  });
});

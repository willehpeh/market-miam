import { ListedOrderView } from './listed-order';

export const listedOrder = (overrides: Partial<ListedOrderView> = {}): ListedOrderView => ({
  number: 1,
  lines: [{ name: 'Bourguignon', quantity: 1 }],
  total: 1300,
  receivedAt: '11:42',
  state: 'awaiting-answer',
  ...overrides,
});

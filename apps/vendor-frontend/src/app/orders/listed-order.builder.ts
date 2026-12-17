import { ListedOrderView } from './listed-order';

export const listedOrder = (overrides: Partial<ListedOrderView> = {}): ListedOrderView => ({
  orderId: 'order-1',
  number: 1,
  lines: [{ name: 'Bourguignon', quantity: 1 }],
  total: 1300,
  receivedAt: '11:42',
  answerBy: '11:52',
  state: 'awaiting-answer',
  ...overrides,
});

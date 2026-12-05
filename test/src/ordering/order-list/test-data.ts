import { ListedOrder } from '@market-miam/ordering';

export const listedOrder = (number: number): ListedOrder => ({
  number,
  lines: [{ dishId: 'dish-id', name: 'Dish', quantity: 1, unitPrice: 1250 }],
  receivedAt: '2026-11-21T09:00:00.000Z',
  status: 'awaiting-answer',
});

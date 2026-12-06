export type ListedOrderLine = {
  name: string;
  quantity: number;
};

export type ListedOrder = {
  number: number;
  lines: ListedOrderLine[];
  total: number;
  receivedAt: string;
  status: 'awaiting-answer';
};

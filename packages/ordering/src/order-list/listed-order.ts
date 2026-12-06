export type ListedOrderLine = {
  name: string;
  quantity: number;
  unitPrice: number;
};

export type ListedOrder = {
  number: number;
  lines: ListedOrderLine[];
  receivedAt: string;
  status: 'awaiting-answer';
};

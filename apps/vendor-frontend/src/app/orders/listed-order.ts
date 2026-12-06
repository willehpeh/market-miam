export interface ListedOrderView {
  number: number;
  lines: { name: string; quantity: number }[];
  total: number;
  receivedAt: string;
}

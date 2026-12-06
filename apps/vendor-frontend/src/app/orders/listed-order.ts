export interface ListedOrderView {
  number: number;
  lines: { name: string; quantity: number }[];
  receivedAt: string;
}

export class OrdersToAnswer {
  constructor(private readonly orderIds: string[]) {}

  hasNewSince(before: OrdersToAnswer): boolean {
    return this.orderIds.some((orderId) => !before.orderIds.includes(orderId));
  }

  isEmpty(): boolean {
    return this.orderIds.length === 0;
  }
}

export type BasketLine = { itemId: string; quantity: number; variantId?: string };

export function sameLine(line: BasketLine, other: BasketLine): boolean {
  return line.itemId === other.itemId && line.variantId === other.variantId;
}

export type BasketLine = { itemId: string; quantity: number; variant?: string };

export function sameLine(line: BasketLine, other: BasketLine): boolean {
  return line.itemId === other.itemId && line.variant === other.variant;
}

import { Stall } from '@market-miam/ordering';

export class AlarmedStall {
  constructor(private readonly stall: Stall) {}

  subdomain(): string {
    return this.stall.subdomain().value();
  }

  whereOn(date: string): string[] {
    const { name, market } = this.stall.value();
    return [`Stall: ${this.subdomain()}${name ? ` (${name})` : ''}`, `Market: ${market}`, `Market day: ${date}`];
  }
}

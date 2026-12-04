import { BrowserLocation } from './browser-location';

export class FakeBrowserLocation implements BrowserLocation {
  private readonly addresses: string[] = [];

  assign(url: string): void {
    this.addresses.push(url);
  }

  assigned(): string[] {
    return [...this.addresses];
  }
}

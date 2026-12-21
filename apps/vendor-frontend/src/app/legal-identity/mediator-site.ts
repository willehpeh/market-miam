export class MediatorSite {
  constructor(private readonly typed: string) {}

  address(): string {
    const trimmed = this.typed.trim();
    return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  }

  isAnAddress(): boolean {
    return URL.canParse(this.address());
  }
}

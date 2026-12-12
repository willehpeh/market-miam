export class InternationalPhone {
  private readonly digits: string;

  constructor(typed: string) {
    this.digits = typed.replace(/[\s.-]/g, '');
  }

  value(): string | null {
    if (/^\+\d+$/.test(this.digits)) {
      return this.digits;
    }
    return /^0\d{9}$/.test(this.digits) ? `+33${this.digits.slice(1)}` : null;
  }
}

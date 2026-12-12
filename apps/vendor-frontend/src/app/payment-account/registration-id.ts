export class RegistrationId {
  constructor(private readonly id: string) {}

  value(): string {
    return this.id;
  }
}

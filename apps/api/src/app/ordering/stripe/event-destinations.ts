export class EventDestinationId {
  constructor(private readonly _value: string) {}

  value(): string {
    return this._value;
  }
}

export abstract class EventDestinations {
  abstract setEvents(destination: EventDestinationId, types: string[]): Promise<void>;
}

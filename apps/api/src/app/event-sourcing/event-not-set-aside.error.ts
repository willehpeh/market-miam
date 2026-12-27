export class EventNotSetAsideError extends Error {
  override readonly name = 'EventNotSetAsideError';

  constructor(processor: string, position: number) {
    super(`No event at position ${position} is set aside for ${processor}`);
  }
}

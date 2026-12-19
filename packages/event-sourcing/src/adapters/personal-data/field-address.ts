export class FieldAddress {
  constructor(
    private readonly streamId: string,
    private readonly eventType: string,
    private readonly field: string,
    private readonly streamPosition: number,
  ) {}

  fieldBinding(): Buffer {
    return Buffer.from(`${this.streamId}\u0000${this.eventType}\u0000${this.field}`, 'utf8');
  }

  positionBinding(): Buffer {
    return Buffer.concat(
      [this.streamId, this.eventType, this.field, String(this.streamPosition)].flatMap((component) => {
        const bytes = Buffer.from(component, 'utf8');
        const length = Buffer.alloc(4);
        length.writeUInt32BE(bytes.length);
        return [length, bytes];
      }),
    );
  }

  described(): string {
    return `"${this.field}" of "${this.eventType}" at ${this.streamId}#${this.streamPosition}`;
  }
}

import { EventMetadata } from '../event-store/event-metadata';

export class SpanMetadata {
  static none(): SpanMetadata {
    return new SpanMetadata({});
  }

  constructor(private readonly attributeByMetadataKey: Readonly<Record<string, string>>) {}

  attributesFrom(metadata: Record<string, unknown> | undefined): Record<string, string | undefined> {
    const carried = new EventMetadata(metadata);
    return Object.fromEntries(
      Object.entries(this.attributeByMetadataKey).map(([key, attribute]) => [attribute, carried.text(key)]),
    );
  }
}

import { EventMetadata } from './event-metadata';
import { StoredEvent } from './stored-event';
import { LineageNotOpenError } from './lineage-not-open.error';

type Metadata = Record<string, unknown> | undefined;

export interface LineageIds {
  stampedOn(metadata: Metadata): Metadata;
  spanAttributes(): Record<string, string>;
  forOperator(operatorId: string): LineageIds;
  causedBy(event: StoredEvent): LineageIds;
}

class OpenLineage implements LineageIds {
  constructor(
    private readonly correlationId: string,
    private readonly causationId: string,
    private readonly operatorId?: string,
  ) {}

  stampedOn(metadata: Metadata): Metadata {
    return {
      ...metadata,
      correlationId: this.correlationId,
      causationId: this.causationId,
      ...(this.operatorId && { operatorId: this.operatorId }),
    };
  }

  spanAttributes(): Record<string, string> {
    return { 'app.correlation_id': this.correlationId, 'app.causation_id': this.causationId };
  }

  forOperator(operatorId: string): LineageIds {
    return new OpenLineage(this.correlationId, this.causationId, operatorId);
  }

  causedBy(event: StoredEvent): LineageIds {
    return new OpenLineage(this.correlationId, event.id);
  }
}

class NoLineage implements LineageIds {
  stampedOn(metadata: Metadata): Metadata {
    return metadata;
  }

  spanAttributes(): Record<string, string> {
    return {};
  }

  forOperator(): LineageIds {
    throw new LineageNotOpenError();
  }

  causedBy(event: StoredEvent): LineageIds {
    return LineageIds.root(event.id);
  }
}

const NO_LINEAGE = new NoLineage();

export const LineageIds = {
  root(id: string): LineageIds {
    return new OpenLineage(id, id);
  },

  carriedBy(event: StoredEvent): LineageIds {
    const metadata = EventMetadata.of(event);
    const correlationId = metadata.text('correlationId');
    return correlationId
      ? new OpenLineage(correlationId, metadata.text('causationId') as string)
      : NO_LINEAGE;
  },

  none(): LineageIds {
    return NO_LINEAGE;
  },
};

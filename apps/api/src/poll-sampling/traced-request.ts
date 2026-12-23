import { AttributeValue, SpanKind } from '@opentelemetry/api';
import { ReadableSpan, Span } from '@opentelemetry/sdk-trace';
import { Answer } from './answer';
import { Poll } from './poll';

export class TracedRequest {
  private readonly routes: (AttributeValue | undefined)[] = [];
  private readonly held: ReadableSpan[] = [];
  private open = 0;
  private kept?: boolean;

  constructor(private readonly polls: Poll[]) {}

  starts(span: Span): void {
    this.open += 1;
    this.routes.push(span.attributes['http.route']);
  }

  ends(span: ReadableSpan): ReadableSpan[] {
    this.open -= 1;
    if (this.kept !== undefined) {
      return this.kept ? [span] : [];
    }
    this.held.push(span);
    if (span.kind !== SpanKind.SERVER) {
      return [];
    }
    this.kept = this.isKeptOn(new Answer(span, this.routes));
    return this.kept ? this.held.splice(0) : [];
  }

  isOver(): boolean {
    return this.kept !== undefined && this.open === 0;
  }

  heldUnanswered(): ReadableSpan[] {
    return this.held;
  }

  private isKeptOn(answer: Answer): boolean {
    const poll = this.polls.find((candidate) => candidate.isAnsweredBy(answer));
    return !poll || poll.keeps(answer);
  }
}

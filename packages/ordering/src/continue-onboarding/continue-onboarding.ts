import { Command } from '@nestjs/cqrs';

export class ContinueOnboarding extends Command<string> {
  constructor(readonly vendorId: string) { super(); }
}

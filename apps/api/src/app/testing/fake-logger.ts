import { LoggerService } from '@nestjs/common';

export type LoggedLine = { message: unknown; params: unknown[] };

export class FakeLogger implements LoggerService {
  private readonly lines: LoggedLine[] = [];
  private readonly errorLines: LoggedLine[] = [];

  log(message: unknown, ...params: unknown[]): void {
    this.lines.push({ message, params });
  }

  error(message: unknown, ...params: unknown[]): void {
    this.errorLines.push({ message, params });
  }

  warn(message: unknown, ...params: unknown[]): void {
    this.lines.push({ message, params });
  }

  logs(): unknown[] {
    return this.lines.map(({ message }) => message);
  }

  errors(): LoggedLine[] {
    return [...this.errorLines];
  }
}

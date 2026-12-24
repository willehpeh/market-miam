import { SafeHtml } from './safe-html';

export class AlarmPage {
  constructor(
    private readonly title: string,
    private readonly lines: string[],
  ) {}

  text(): string {
    return [this.title, '', ...this.lines].join('\n');
  }

  html(): string {
    const lines = this.lines.map((line) => SafeHtml.of`<p style="font-size:16px;line-height:1.5;margin:0 0 8px;">${line}</p>`);
    return [
      '<!DOCTYPE html>',
      '<html lang="en">',
      '<body style="margin:0;padding:24px;font-family:Helvetica,Arial,sans-serif;color:#2b2622;">',
      SafeHtml.of`<h1 style="font-size:20px;margin:0 0 16px;">${this.title}</h1>`,
      ...lines,
      '</body>',
      '</html>',
    ].join('\n');
  }
}

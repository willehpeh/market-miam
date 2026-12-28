import { SafeHtml } from './safe-html';

export interface EmailBlock {
  text(): string;
  html(): string;
}

export class Paragraph implements EmailBlock {
  constructor(private readonly words: string) {}

  text(): string {
    return this.words;
  }

  html(): string {
    return SafeHtml.of`<tr><td style="font-size:17px;line-height:1.5;padding-bottom:12px;">${this.words}</td></tr>`;
  }
}

export class Listing implements EmailBlock {
  constructor(private readonly rows: string[]) {}

  text(): string {
    return this.rows.join('\n');
  }

  html(): string {
    const rows = this.rows.map((row) => SafeHtml.of`<tr><td style="font-size:15px;line-height:1.5;">${row}</td></tr>`);
    return [...rows, '<tr><td style="padding-bottom:12px;"></td></tr>'].join('\n');
  }
}

export class CodeBlock implements EmailBlock {
  constructor(
    private readonly label: string,
    private readonly code: string,
  ) {}

  text(): string {
    return `${this.label} : ${this.inPairs()}`;
  }

  html(): string {
    return SafeHtml.of`<tr><td style="font-size:14px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;color:#6b625b;padding-bottom:8px;">${this.label}</td></tr>
<tr><td style="font-size:40px;font-weight:bold;letter-spacing:6px;text-align:center;border:2px solid #2b2622;border-radius:16px;background:#ffffff;padding:16px;">${this.inPairs()}</td></tr>
<tr><td style="padding-bottom:12px;"></td></tr>`;
  }

  private inPairs(): string {
    return this.code.replace(/(\d{2})(?=\d)/g, '$1 ');
  }
}

export class PrivacyFootnote implements EmailBlock {
  constructor(private readonly policy: string) {}

  text(): string {
    return `Ce que deviennent vos données : ${this.policy}`;
  }

  html(): string {
    return SafeHtml.of`<tr><td style="font-size:14px;line-height:1.5;color:#6b625b;padding-top:12px;">Ce que deviennent vos données : <a href="${this.policy}" style="color:#6b625b;">politique de confidentialité</a></td></tr>`;
  }
}

export class EmailPage {
  constructor(
    private readonly title: string,
    private readonly blocks: EmailBlock[],
    private readonly action: string,
    private readonly link: string,
    private readonly footnotes: EmailBlock[] = [],
  ) {}

  text(): string {
    return [...this.blocks.map((block) => block.text()), '', `${this.action} : ${this.link}`, ...this.footnotes.map((footnote) => footnote.text())].join('\n');
  }

  html(): string {
    return [this.top(), ...this.blocks.map((block) => block.html()), this.bottom()].join('\n');
  }

  private top(): string {
    return SafeHtml.of`<!DOCTYPE html>
<html lang="fr">
<body style="margin:0;padding:0;background:#f8f4ee;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8f4ee;">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;font-family:Helvetica,Arial,sans-serif;color:#2b2622;">
<tr><td style="font-size:24px;font-weight:bold;padding-bottom:16px;">${this.title}</td></tr>`;
  }

  private bottom(): string {
    return [this.actionRows(), ...this.footnotes.map((footnote) => footnote.html()), this.end()].join('\n');
  }

  private actionRows(): string {
    return SafeHtml.of`<tr><td style="padding-top:12px;"><a href="${this.link}" style="display:inline-block;background:#c0562f;color:#ffffff;text-decoration:none;font-size:17px;font-weight:bold;padding:14px 24px;border-radius:999px;">${this.action}</a></td></tr>
<tr><td style="font-size:14px;line-height:1.5;color:#6b625b;padding-top:24px;">Ou ouvrez ce lien : ${this.link}</td></tr>`;
  }

  private end(): string {
    return `</table>
</td></tr>
</table>
</body>
</html>`;
  }
}

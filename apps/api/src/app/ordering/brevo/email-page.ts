import { SafeHtml } from './safe-html';

export class EmailPage {
  constructor(
    private readonly title: string,
    private readonly lines: [string, string],
    private readonly action: string,
    private readonly link: string,
  ) {}

  text(): string {
    return [...this.lines, '', `${this.action} : ${this.link}`].join('\n');
  }

  html(): string {
    const [first, second] = this.lines;
    return SafeHtml.of`<!DOCTYPE html>
<html lang="fr">
<body style="margin:0;padding:0;background:#f8f4ee;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8f4ee;">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;font-family:Helvetica,Arial,sans-serif;color:#2b2622;">
<tr><td style="font-size:24px;font-weight:bold;padding-bottom:16px;">${this.title}</td></tr>
<tr><td style="font-size:17px;line-height:1.5;padding-bottom:12px;">${first}</td></tr>
<tr><td style="font-size:17px;line-height:1.5;padding-bottom:24px;">${second}</td></tr>
<tr><td><a href="${this.link}" style="display:inline-block;background:#c0562f;color:#ffffff;text-decoration:none;font-size:17px;font-weight:bold;padding:14px 24px;border-radius:999px;">${this.action}</a></td></tr>
<tr><td style="font-size:14px;line-height:1.5;color:#6b625b;padding-top:24px;">Ou ouvrez ce lien : ${this.link}</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
  }
}

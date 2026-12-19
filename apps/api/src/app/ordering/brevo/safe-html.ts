const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export class SafeHtml {
  static of(markup: TemplateStringsArray, ...values: string[]): string {
    return markup.reduce((html, part, index) => html + SafeHtml.escaped(values[index - 1]) + part);
  }

  private static escaped(text: string): string {
    return text.replace(/[&<>"']/g, (character) => ENTITIES[character]);
  }
}

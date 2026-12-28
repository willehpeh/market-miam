import { ReceiptIssuedSnapshot, ReceiptLine, ReceiptVat, SellerSnapshot } from '@market-miam/ordering';
import { EmailWords } from './brevo-email';
import { EmailPage, Listing, Paragraph, PrivacyFootnote } from './email-page';
import { Euros } from './euros';

const DATE = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export class ReceiptIssuedEmail implements EmailWords {
  private readonly page: EmailPage;

  constructor(private readonly issued: ReceiptIssuedSnapshot) {
    const { stall, date, seller, receipt, statusPage } = issued;
    this.page = new EmailPage(
      'Reçu',
      [
        new Paragraph(`Reçu de votre commande n°\u00a0${receipt.number} du ${DATE.format(new Date(`${date}T12:00:00Z`))}, ${stall.name} (${stall.market}).`),
        new Listing(receipt.lines.map((line) => this.lineRow(line))),
        new Listing([`Total TTC : ${new Euros(receipt.total).value()}`, ...this.vatRows(receipt.vat)]),
        new Listing(this.sellerRows(seller)),
        new Paragraph('Conservez cet email : il vaut preuve d’achat et ne pourra pas vous être renvoyé.'),
      ],
      'Voir ma commande',
      statusPage,
      [new PrivacyFootnote(issued.privacyPolicy)],
    );
  }

  subject(): string {
    return `Reçu de la commande n°\u00a0${this.issued.receipt.number} · ${this.issued.stall.name}`;
  }

  text(): string {
    return this.page.text();
  }

  html(): string {
    return this.page.html();
  }

  private lineRow({ quantity, name, variant, total }: ReceiptLine): string {
    return `${quantity}\u00a0× ${variant === undefined ? name : `${name} (${variant})`} : ${new Euros(total).value()}`;
  }

  private vatRows(vat: ReceiptVat): string[] {
    switch (vat.kind) {
      case 'by-rate':
        return vat.rates.map(({ vatBasisPoints, vat, ht }) => `TVA ${String(vatBasisPoints / 100).replace('.', ',')}\u00a0% : ${new Euros(vat).value()} (HT ${new Euros(ht).value()})`);
      case 'not-applicable':
        return [`TVA non applicable, art. ${vat.article}`];
    }
  }

  private sellerRows({ legalName, address, siret, vatNumber }: SellerSnapshot): string[] {
    return [`Vendu par ${legalName}`, address, `SIRET ${siret}`, ...(vatNumber === undefined ? [] : [`TVA intracommunautaire ${vatNumber}`])];
  }
}

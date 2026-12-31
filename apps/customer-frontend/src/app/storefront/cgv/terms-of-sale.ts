import { Editeur } from '../customer-storefront';
import { PublishedStorefrontViewModel } from '../storefront-view-model';

type Mediator = NonNullable<Editeur['mediator']>;

export type TermsBlock =
  | { kind: 'title' | 'version' | 'heading' | 'paragraph'; text: string }
  | { kind: 'box'; paragraphs: string[] };

export class TermsOfSale {
  private constructor(
    private readonly storefront: string,
    private readonly editeur: Editeur,
    private readonly mediator: Mediator,
  ) {}

  static of({ name, editeur }: PublishedStorefrontViewModel): TermsOfSale | null {
    return editeur?.mediator ? new TermsOfSale(name, editeur, editeur.mediator) : null;
  }

  async fingerprint(): Promise<string> {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(this.text()));
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  }

  blocks(): TermsBlock[] {
    return [
      { kind: 'title', text: `Conditions générales de vente de ${this.storefront}` },
      { kind: 'version', text: `Version du 30 décembre 2026. Texte provisoire, en attente de relecture juridique.` },
      { kind: 'heading', text: `1. Le vendeur` },
      { kind: 'paragraph', text: `Les commandes passées sur cette vitrine sont conclues avec ${this.seller()}` },
      { kind: 'paragraph', text: `La vitrine fonctionne sur Market Miam, édité par William Alexander, entrepreneur individuel, 95 avenue de Verdun, 93230 Romainville, qui l'héberge et fournit le service de commande. Market Miam n'est pas partie à la vente : il ne vend rien, ne prépare rien et ne reçoit jamais le paiement.` },
      { kind: 'heading', text: `2. Champ d'application` },
      { kind: 'paragraph', text: `Ces conditions s'appliquent aux commandes passées en ligne sur cette vitrine par un consommateur, pour retirer des plats au stand du traiteur. Elles ne s'appliquent pas aux achats faits directement au stand. Vous les acceptez en cochant la case prévue avant de commander ; la version applicable à votre commande est celle que vous avez acceptée.` },
      { kind: 'heading', text: `3. Les plats` },
      { kind: 'paragraph', text: `Chaque plat est décrit sur la vitrine : sa composition, son prix et, pour un plat proposé en plusieurs formats, le prix de chacun. La fiche de chaque plat indique les allergènes que le traiteur a déclarés parmi les 14 de la réglementation ; pour toute question sur la composition d'un plat, demandez au traiteur avant de commander.` },
      { kind: 'paragraph', text: `Seuls les plats du marché en cours peuvent être commandés, pour le jour même, dans la limite de ce qui reste. Un plat épuisé ne peut plus être commandé.` },
      { kind: 'heading', text: `4. Les prix` },
      { kind: 'paragraph', text: `Les prix sont indiqués en euros, toutes taxes comprises. Le prix appliqué est celui affiché au moment de la commande. Aucun frais n'est ajouté : il n'y a ni livraison ni frais de service.` },
      { kind: 'paragraph', text: `Une commande ne peut pas dépasser 119,99 €.` },
      { kind: 'heading', text: `5. Passer commande` },
      { kind: 'paragraph', text: `1. Vous choisissez vos plats et leurs quantités, que vous retrouvez dans votre panier, où vous pouvez les modifier.` },
      { kind: 'paragraph', text: `2. Vous acceptez ces conditions, puis vous êtes conduit sur la page de paiement sécurisée de Stripe, où vous saisissez votre adresse e-mail et votre carte.` },
      { kind: 'paragraph', text: `3. En validant le paiement, vous passez une commande avec obligation de paiement. Votre carte est autorisée pour le montant de la commande, sans être débitée, et vous recevez par e-mail un accusé de réception avec un lien pour suivre votre commande.` },
      { kind: 'paragraph', text: `4. Le traiteur répond à votre commande dans les 15 minutes, et au plus tard à l'heure de fin du marché. La vente est conclue lorsqu'il l'accepte. Il ne peut la refuser que dans les cas prévus à l'article 6.` },
      { kind: 'paragraph', text: `Avant de valider le paiement, vous pouvez à tout moment revenir en arrière et corriger votre commande.` },
      { kind: 'heading', text: `6. Acceptation, refus, annulation` },
      { kind: 'paragraph', text: `Lorsque le traiteur accepte votre commande, le montant autorisé est débité de votre carte et vous recevez par e-mail la confirmation de votre commande, avec votre code de retrait. Cet e-mail confirme le contrat sur un support durable : conservez-le.` },
      { kind: 'paragraph', text: `Le traiteur ne peut refuser votre commande que dans deux cas : l'un de ses plats est épuisé, et la commande est alors refusée en entier, l'e-mail vous indiquant le plat ; ou le traiteur a fermé son stand avant de l'avoir acceptée. Si le traiteur, occupé à son stand, n'a pas pu répondre dans le délai, votre commande expire. Dans tous ces cas, l'autorisation sur votre carte est annulée, rien n'est débité, et vous en êtes averti par e-mail.` },
      { kind: 'paragraph', text: `Tant que le traiteur n'a pas accepté votre commande, vous pouvez l'annuler depuis la page de suivi : rien n'est débité.` },
      { kind: 'heading', text: `7. Le paiement` },
      { kind: 'paragraph', text: `Le paiement se fait par carte, sur la page de Stripe, sur le compte du traiteur auprès de Stripe. Ni Market Miam ni le traiteur n'ont connaissance des données de votre carte. Tout remboursement est fait sur la carte qui a servi au paiement, jamais en espèces.` },
      { kind: 'heading', text: `8. Le retrait` },
      { kind: 'paragraph', text: `Votre commande est à retirer au stand du traiteur, sur le marché et le jour de la commande, avant l'heure de fin du marché affichée sur la vitrine. Il n'y a pas de livraison.` },
      { kind: 'paragraph', text: `Au stand, donnez votre code de retrait : le traiteur le saisit et vous remet votre commande. Si vous avez perdu votre code, le traiteur peut vous remettre votre commande sans code ; vous en êtes aussitôt averti par e-mail. Si vous recevez cet avis sans avoir retiré votre commande, prévenez le traiteur sans attendre : il lui revient de prouver qu'il vous l'a remise, et à défaut il vous rembourse.` },
      { kind: 'heading', text: `9. Commande non retirée` },
      { kind: 'paragraph', text: `Les plats sont préparés pour vous et ne peuvent pas être revendus. Une commande payée et non retirée à l'heure de fin du marché reste due : le traiteur conserve le paiement, et vous en êtes averti par e-mail.` },
      { kind: 'paragraph', text: `Toutefois, le traiteur vous rembourse intégralement :` },
      { kind: 'paragraph', text: `– s'il a fermé son stand avant l'heure de fin du marché sans le rouvrir ; ce remboursement est automatique ;` },
      { kind: 'paragraph', text: `– si vous vous êtes présenté au stand avant l'heure de fin du marché et que votre commande ne vous a pas été remise ; signalez-le-lui dès que possible, et au plus tard dans les 48 heures.` },
      { kind: 'heading', text: `10. Pas de droit de rétractation` },
      { kind: 'paragraph', text: `Conformément à l'article L221-28, 4°, du code de la consommation, le droit de rétractation ne s'applique pas à votre commande : elle porte sur des denrées susceptibles de se détériorer rapidement. Vous pouvez en revanche l'annuler tant que le traiteur ne l'a pas acceptée (article 6).` },
      { kind: 'heading', text: `11. Conformité et réclamations` },
      { kind: 'paragraph', text: `Le traiteur répond de la conformité des plats vendus (articles L217-3 et suivants du code de la consommation) et de leurs vices cachés (articles 1641 et suivants du code civil). Si un plat ne correspond pas à votre commande ou n'est pas propre à la consommation, signalez-le au traiteur au stand ou à ${this.editeur.contactEmail} : il vous le remplace ou vous rembourse.` },
      { kind: 'paragraph', text: `Tout remboursement dû en application de ces conditions est fait au plus tard 14 jours après que le traiteur en a connaissance.` },
      {
        kind: 'box',
        paragraphs: [
          `Le consommateur dispose d'un délai de deux ans à compter de la délivrance du bien pour obtenir la mise en œuvre de la garantie légale de conformité en cas d'apparition d'un défaut de conformité. Durant ce délai, le consommateur n'est tenu d'établir que l'existence du défaut de conformité et non la date d'apparition de celui-ci.`,
          `Lorsque le contrat de vente du bien prévoit la fourniture d'un contenu numérique ou d'un service numérique de manière continue pendant une durée supérieure à deux ans, la garantie légale est applicable à ce contenu numérique ou ce service numérique tout au long de la période de fourniture prévue. Durant ce délai, le consommateur n'est tenu d'établir que l'existence du défaut de conformité affectant le contenu numérique ou le service numérique et non la date d'apparition de celui-ci.`,
          `La garantie légale de conformité emporte obligation pour le professionnel, le cas échéant, de fournir toutes les mises à jour nécessaires au maintien de la conformité du bien.`,
          `La garantie légale de conformité donne au consommateur droit à la réparation ou au remplacement du bien dans un délai de trente jours suivant sa demande, sans frais et sans inconvénient majeur pour lui.`,
          `Si le bien est réparé dans le cadre de la garantie légale de conformité, le consommateur bénéficie d'une extension de six mois de la garantie initiale.`,
          `Si le consommateur demande la réparation du bien, mais que le vendeur impose le remplacement, la garantie légale de conformité est renouvelée pour une période de deux ans à compter de la date de remplacement du bien.`,
          `Le consommateur peut obtenir une réduction du prix d'achat en conservant le bien ou mettre fin au contrat en se faisant rembourser intégralement contre restitution du bien, si :`,
          `1° Le professionnel refuse de réparer ou de remplacer le bien ;`,
          `2° La réparation ou le remplacement du bien intervient après un délai de trente jours ;`,
          `3° La réparation ou le remplacement du bien occasionne un inconvénient majeur pour le consommateur, notamment lorsque le consommateur supporte définitivement les frais de reprise ou d'enlèvement du bien non conforme, ou s'il supporte les frais d'installation du bien réparé ou de remplacement ;`,
          `4° La non-conformité du bien persiste en dépit de la tentative de mise en conformité du vendeur restée infructueuse.`,
          `Le consommateur a également droit à une réduction du prix du bien ou à la résolution du contrat lorsque le défaut de conformité est si grave qu'il justifie que la réduction du prix ou la résolution du contrat soit immédiate. Le consommateur n'est alors pas tenu de demander la réparation ou le remplacement du bien au préalable.`,
          `Le consommateur n'a pas droit à la résolution de la vente si le défaut de conformité est mineur.`,
          `Toute période d'immobilisation du bien en vue de sa réparation ou de son remplacement suspend la garantie qui restait à courir jusqu'à la délivrance du bien remis en état.`,
          `Les droits mentionnés ci-dessus résultent de l'application des articles L. 217-1 à L. 217-32 du code de la consommation.`,
          `Le vendeur qui fait obstacle de mauvaise foi à la mise en œuvre de la garantie légale de conformité encourt une amende civile d'un montant maximal de 300 000 euros, qui peut être porté jusqu'à 10 % du chiffre d'affaires moyen annuel (article L. 241-5 du code de la consommation).`,
          `Le consommateur bénéficie également de la garantie légale des vices cachés en application des articles 1641 à 1649 du code civil, pendant une durée de deux ans à compter de la découverte du défaut. Cette garantie donne droit à une réduction de prix si le bien est conservé ou à un remboursement intégral contre restitution du bien.`,
        ],
      },
      { kind: 'heading', text: `12. Médiation` },
      { kind: 'paragraph', text: `Pour toute réclamation, adressez-vous d'abord au traiteur, à ${this.editeur.contactEmail}. Si votre réclamation n'aboutit pas, vous pouvez recourir gratuitement au médiateur de la consommation dont relève le traiteur : ${this.mediator.name}, ${this.mediator.url}, dans un délai d'un an après votre réclamation écrite.` },
      { kind: 'heading', text: `13. Vos données` },
      { kind: 'paragraph', text: `Les données nécessaires à votre commande (votre adresse e-mail, le contenu et le montant de votre commande, votre code de retrait) sont traitées pour la passer, la suivre et vous la remettre. La section « Confidentialité » des mentions légales de cette vitrine dit qui les traite, avec quels prestataires, combien de temps elles sont conservées et comment exercer vos droits.` },
      { kind: 'heading', text: `14. Droit applicable` },
      { kind: 'paragraph', text: `Ces conditions et les ventes qu'elles régissent sont soumises au droit français. Elles sont rédigées en français. En cas de litige, vous pouvez saisir, à votre choix, la juridiction du lieu où vous demeuriez au moment de la commande ou celle du lieu du retrait.` },
    ];
  }

  text(): string {
    return this.blocks()
      .flatMap((block) => (block.kind === 'box' ? block.paragraphs : [block.text]))
      .join('\n\n');
  }

  private seller(): string {
    const { legalName, company, address, siret, vatNumber, contactEmail, phone } = this.editeur;
    const registration = company
      ? `, ${company.legalForm} au capital de ${company.shareCapital}, RCS ${company.registryCity} ${company.siren}`
      : '';
    const vat = vatNumber ? `n° de TVA intracommunautaire ${vatNumber}` : 'TVA non applicable, art. 293 B du CGI';
    return `${legalName}${registration}, ${address}, SIRET ${siret}, ${vat}, joignable à ${contactEmail} et au ${phone} (« le traiteur »).`;
  }
}

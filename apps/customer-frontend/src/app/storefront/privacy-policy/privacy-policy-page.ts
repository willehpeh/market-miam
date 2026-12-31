import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NotFound } from '../../core/not-found';
import { BackToStorefrontHeader } from '../layout/back-to-storefront-header';
import { StorefrontFacade } from '../storefront.facade';

@Component({
  selector: 'app-privacy-policy-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackToStorefrontHeader, NotFound],
  template: `
    @if (storefront(); as storefront) {
      @if (storefront.editeur; as vendor) {
        @let stall = storefront.name;
        <app-back-to-storefront-header [name]="stall" />

        <article class="legal max-w-2xl space-y-3 px-5 py-6 text-ink-soft lg:px-8 lg:py-10">
          <h1 class="text-3xl font-bold tracking-tight text-ink lg:text-4xl">Politique de confidentialité</h1>
          <p class="text-sm italic">Version du 31 décembre 2026. Texte provisoire, en attente de relecture juridique.</p>
          <p>
            Cette page dit ce que deviennent vos données quand vous consultez la vitrine de {{ stall }} et quand vous y
            commandez.
          </p>

          <h2>Qui est responsable de quoi</h2>
          <p>
            <strong class="text-ink">{{ vendor.legalName }}</strong>, {{ vendor.address }},
            <a [href]="'mailto:' + vendor.contactEmail">{{ vendor.contactEmail }}</a> (« le traiteur »), vous vend ses
            plats. Le traiteur est responsable de ce qui relève de la vente : votre commande, son paiement, encaissé sur
            son propre compte Stripe, et sa comptabilité.
          </p>
          <p>
            <strong class="text-ink">Market Miam</strong> — William Alexander, entrepreneur individuel, 95 avenue de
            Verdun, 93230 Romainville, <a href="mailto:contact@marketmiam.fr">contact&#64;marketmiam.fr</a> — édite et
            héberge cette vitrine et fournit le service de commande. Market Miam est responsable de ce que ce service
            traite : votre prénom, votre adresse mail, votre code de retrait, les mails qui vous sont envoyés et les
            données techniques.
          </p>
          <p>
            Un seul contact suffit pour toute question ou demande :
            <a href="mailto:contact@marketmiam.fr">contact&#64;marketmiam.fr</a>. Market Miam transmet au traiteur ce qui
            le concerne.
          </p>

          <h2>Si vous consultez seulement la vitrine</h2>
          <p>
            Rien de ce que vous tapez n'est collecté. Afficher la page suffit cependant à transmettre votre adresse IP et
            les informations habituelles de votre navigateur aux prestataires techniques listés plus bas. Ces données
            servent uniquement à vous envoyer la page, à la protéger contre les abus et à diagnostiquer les pannes. Base
            légale : intérêt légitime.
          </p>

          <h2>Si vous commandez</h2>
          <div class="overflow-x-auto">
            <table>
              <thead>
                <tr><th>Donnée</th><th>D'où elle vient</th><th>À quoi elle sert</th><th>Base légale</th></tr>
              </thead>
              <tbody>
                <tr>
                  <td>Votre prénom, si vous le donnez</td>
                  <td>Vous le tapez dans le panier</td>
                  <td>Pour que le traiteur vous reconnaisse au stand</td>
                  <td>Exécution de votre commande</td>
                </tr>
                <tr>
                  <td>Votre adresse mail</td>
                  <td>Vous la tapez sur la page de paiement de Stripe</td>
                  <td>Vous envoyer le suivi de votre commande, votre code de retrait, votre reçu et, s'il y a lieu, l'avis d'un remboursement</td>
                  <td>Exécution de votre commande</td>
                </tr>
                <tr>
                  <td>Votre commande : plats, quantités, montants, marché, date et heures</td>
                  <td>Votre panier, puis les étapes de la commande</td>
                  <td>La préparer, l'encaisser, la rembourser s'il le faut ; tenir les comptes du traiteur</td>
                  <td>Exécution de votre commande, puis obligation légale de conserver les pièces comptables</td>
                </tr>
                <tr>
                  <td>Votre code de retrait</td>
                  <td>Créé quand le paiement est encaissé</td>
                  <td>Montrer au stand que la commande est la vôtre</td>
                  <td>Exécution de votre commande</td>
                </tr>
                <tr>
                  <td>Les identifiants du paiement chez Stripe</td>
                  <td>Stripe</td>
                  <td>Relier un paiement, un remboursement ou une contestation à sa commande</td>
                  <td>Exécution de votre commande, puis obligation légale</td>
                </tr>
                <tr>
                  <td>Données techniques : adresse IP, navigateur, date et heure des requêtes</td>
                  <td>Votre navigateur</td>
                  <td>Afficher les pages, les protéger contre les abus, diagnostiquer les pannes</td>
                  <td>Intérêt légitime</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p>
            Votre adresse mail est nécessaire pour commander : sans elle, ni suivi, ni code de retrait. Votre prénom est
            facultatif. Aucun compte n'est créé, et ni votre nom de famille, ni votre téléphone, ni votre adresse postale
            ne vous sont demandés par la vitrine.
          </p>
          <p>
            Les informations de votre carte bancaire sont saisies sur la page de Stripe, qui vous demande aussi le nom du
            titulaire de la carte. Le numéro de la carte n'arrive jamais chez Market Miam ni chez le traiteur : aucun
            des deux ne le voit.
          </p>
          <p>Vos données ne sont ni vendues, ni utilisées pour de la publicité ou de la prospection.</p>

          <h2>Qui reçoit vos données</h2>
          <p>
            <strong class="text-ink">Le traiteur</strong> voit votre prénom et votre commande, pour la préparer et vous
            la remettre. Market Miam ne lui transmet pas votre adresse mail ; mais dans son espace Stripe, où figurent ses
            paiements, il voit pour chacun votre adresse mail et le nom du titulaire de la carte.
          </p>
          <p>Ces prestataires interviennent :</p>
          <div class="overflow-x-auto">
            <table>
              <thead>
                <tr><th>Prestataire</th><th>Rôle et données reçues</th><th>Où</th></tr>
              </thead>
              <tbody>
                <tr>
                  <td>Stripe Payments Europe, Limited (Irlande) et les sociétés de son groupe</td>
                  <td>Paiement par carte, sur le compte du traiteur ; reçoit votre adresse mail, les informations de votre carte, le montant et, joint au paiement, votre prénom</td>
                  <td>UE et États-Unis</td>
                </tr>
                <tr>
                  <td>Sendinblue SAS — Brevo (France)</td>
                  <td>Envoi des mails de commande ; reçoit votre adresse mail et le contenu de ces mails, dont votre code de retrait</td>
                  <td>UE</td>
                </tr>
                <tr>
                  <td>Render Services, Inc. (États-Unis)</td>
                  <td>Hébergement du service et de sa base de données ; toutes les données de la commande y sont enregistrées</td>
                  <td>Serveurs à Francfort (UE) ; société américaine</td>
                </tr>
                <tr>
                  <td>Hound Technology, Inc. — Honeycomb (États-Unis)</td>
                  <td>Supervision technique ; reçoit des données techniques et l'identifiant de la commande, ni votre prénom ni votre adresse mail</td>
                  <td>États-Unis</td>
                </tr>
                <tr>
                  <td>Cloudinary Inc. (États-Unis)</td>
                  <td>Affichage des photos ; reçoit votre adresse IP et les informations de votre navigateur</td>
                  <td>États-Unis</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p>
            Stripe encaisse le paiement pour le compte du traiteur. Stripe traite aussi vos données pour son propre
            compte, notamment pour lutter contre la fraude et respecter ses obligations légales, comme le décrit sa
            politique de confidentialité :
            <a href="https://stripe.com/fr/privacy" target="_blank" rel="noopener">stripe.com/fr/privacy</a>. La banque
            qui a émis votre carte reçoit elle aussi ce que le paiement exige.
          </p>
          <p>Les polices de caractères et les icônes sont servies par la vitrine elle-même : aucun autre service tiers n'est contacté.</p>

          <h2>Paiement et lutte contre la fraude</h2>
          <p>
            Stripe évalue chaque paiement de façon automatique et peut le refuser sans intervention humaine. Votre banque
            peut aussi demander une authentification ou refuser le paiement. Ni Market Miam ni le traiteur ne prennent
            cette décision. Si un paiement est refusé à tort, vous pouvez demander à Stripe un examen par une personne,
            selon sa politique de confidentialité, ou écrire à
            <a href="mailto:contact@marketmiam.fr">contact&#64;marketmiam.fr</a>.
          </p>

          <h2>Combien de temps</h2>
          <div class="overflow-x-auto">
            <table>
              <thead>
                <tr><th>Donnée</th><th>Durée</th></tr>
              </thead>
              <tbody>
                <tr>
                  <td>Votre prénom, votre adresse mail et votre code de retrait, dans le service</td>
                  <td>Rendus définitivement illisibles à minuit, heure de Paris, le jour du marché, que la commande ait abouti ou non</td>
                </tr>
                <tr>
                  <td>Les mêmes, dans les sauvegardes de la base de données</td>
                  <td>Jusqu'à 7 jours de plus, le temps que les sauvegardes expirent</td>
                </tr>
                <tr>
                  <td>Votre adresse mail, dans les journaux d'envoi de Brevo</td>
                  <td>30 jours</td>
                </tr>
                <tr>
                  <td>La commande elle-même : plats, montants, heures et identifiants du paiement, sans prénom ni adresse mail</td>
                  <td>10 ans, durée de conservation des pièces comptables (article L123-22 du code de commerce)</td>
                </tr>
                <tr>
                  <td>Ce que Stripe détient : votre adresse mail, le nom du titulaire de la carte, le paiement, votre prénom</td>
                  <td>Les durées que Stripe fixe pour respecter ses propres obligations ; Market Miam ne peut pas les y effacer</td>
                </tr>
                <tr>
                  <td>Données techniques</td>
                  <td>7 jours chez Render, 60 jours chez Honeycomb, jusqu'à un an chez Cloudinary (90 jours en ligne, puis en archive)</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p>
            Après minuit, la commande conservée ne porte plus rien qui vous nomme. Elle reste toutefois reliée à un
            paiement chez Stripe, qui, lui, vous connaît : elle n'est donc pas anonyme. Les mails que vous avez reçus
            restent dans votre boîte tant que vous les y laissez.
          </p>

          <h2>Hors de l'Union européenne</h2>
          <p>
            Render, Honeycomb, Cloudinary et le groupe Stripe sont des sociétés américaines ou transfèrent des données aux
            États-Unis. Ces transferts sont encadrés par le Data Privacy Framework UE–États-Unis, et à défaut par les
            clauses contractuelles types de la Commission européenne. Une copie de ces garanties est disponible sur
            demande à <a href="mailto:contact@marketmiam.fr">contact&#64;marketmiam.fr</a>.
          </p>

          <h2>Dans votre navigateur</h2>
          <p>
            La vitrine ne dépose aucun cookie. Il n'y a pas de mesure d'audience, pas de publicité, et donc pas de bandeau
            de consentement.
          </p>
          <p>
            Votre panier est gardé par votre navigateur, dans l'onglet ouvert (stockage de session), pour que vous le
            retrouviez d'une page à l'autre et au retour du paiement. Il ne contient que les plats choisis et leurs
            quantités, ne quitte votre navigateur que lorsque vous commandez, et disparaît à la fermeture de l'onglet.
            Nécessaire au panier, ce stockage ne demande pas de consentement.
          </p>
          <p>
            La page de paiement est celle de Stripe, sur son propre site : Stripe y dépose ses propres cookies,
            nécessaires au paiement et à la lutte contre la fraude.
          </p>

          <h2>Si vous appelez le traiteur</h2>
          <p>
            Le numéro affiché est celui de {{ vendor.legalName }}. Ce que vous échangez par téléphone, commande comprise,
            relève de {{ vendor.legalName }} et non de Market Miam.
          </p>

          <h2>Vos droits</h2>
          <p>
            Vous pouvez accéder à vos données, les faire rectifier ou effacer, en demander une copie réutilisable, vous
            opposer à leur traitement ou le faire limiter. Écrivez à
            <a href="mailto:contact@marketmiam.fr">contact&#64;marketmiam.fr</a> : la réponse arrive sous un mois.
          </p>
          <p>
            Pour une commande, joignez le lien de suivi reçu par mail : il suffit à vous reconnaître, et aucune pièce
            d'identité ne vous sera demandée. Pour une simple visite, Market Miam ne connaît de vous qu'une adresse IP
            et aura sans doute besoin de la date et de l'heure de votre visite.
          </p>
          <p>
            Ce que cela permet en pratique : le jour du marché, vos coordonnées peuvent encore être retrouvées et vous
            être communiquées ; elles sont de toute façon effacées à minuit, sans que vous ayez à le demander. À partir
            de minuit, elles sont illisibles pour tout le monde, Market Miam compris : il ne reste alors rien à vous
            communiquer ni à effacer, hormis la commande, qui ne vous nomme plus et que la loi impose de conserver. Pour ce que Stripe détient, adressez-vous à Stripe ou au traiteur, dont les coordonnées
            figurent en haut de cette page.
          </p>
          <p>
            Vous pouvez aussi saisir la CNIL (<a href="https://www.cnil.fr" target="_blank" rel="noopener">cnil.fr</a>).
          </p>

          <h2>Si cette page change</h2>
          <p>
            Sa date figure en tête. Le code de Market Miam est public
            (<a href="https://github.com/willehpeh/market-miam" target="_blank" rel="noopener">github.com/willehpeh/market-miam</a>) :
            chaque version de cette page y est conservée, et chacune de ses affirmations peut y être vérifiée.
          </p>
        </article>
      } @else {
        <app-not-found>Page introuvable</app-not-found>
      }
    }
  `,
  styles: `
    .legal h2 { margin-top: 1.5rem; font-weight: 700; color: var(--color-ink); }
    .legal a { color: var(--color-brand); }
    .legal table { width: 100%; border-collapse: collapse; font-size: 0.875rem; }
    .legal th, .legal td { text-align: left; vertical-align: top; padding: 0.5rem 0.75rem 0.5rem 0; border-bottom: 1px solid var(--color-line); }
    .legal th { color: var(--color-ink); }
  `,
})
export class PrivacyPolicyPage {
  protected readonly storefront = inject(StorefrontFacade).published;
}

import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { applyWhen, form, FormField, validate } from '@angular/forms/signals';
import { LegalIdentityFacade } from './legal-identity.facade';
import { groupedSiret, isSiret } from './siret';
import { VatNumber } from './vat-number';
import { MediatorSite } from './mediator-site';
import { LegalIdentityView } from './legal-identity';
import { StorefrontFacade } from '../storefront/storefront.facade';
import { Card } from '../core/card';
import { Feeds } from '../core/feeds';
import { Attempt } from '../core/attempt';
import { Spinner } from '../core/spinner';

@Component({
  selector: 'mm-legal-identity-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Card, FormField, Spinner],
  template: `
    <mm-card back="/dashboard">
      @if (feeds.loading()) {
        <div class="mx-auto grid h-32 place-items-center">
          <mm-spinner label="Chargement de vos mentions légales…" />
        </div>
      } @else if (feeds.failed()) {
        <p class="text-sm text-ink-soft">Vos mentions légales n'ont pas pu être chargées.</p>
        <button type="button" class="mt-4" (click)="load()">Réessayer</button>
      } @else {
        <form novalidate (submit)="submit($event)">
          <h1 class="text-xl leading-tight">Vos mentions légales</h1>
          <p class="mt-2 text-sm text-ink-soft">
            Elles apparaissent sur votre vitrine, comme la loi le demande. Notre
            <a href="https://marketmiam.fr/confidentialite-traiteurs" target="_blank" rel="noopener" class="underline">politique de confidentialité</a>
            dit comment nous les conservons.
          </p>

          <div class="mt-5 space-y-4">
            <div>
              <label for="siret" class="field-label">SIRET</label>
              <input
                id="siret"
                type="text"
                inputmode="numeric"
                class="mt-1"
                [formField]="fields.siret"
                (input)="lookUp($event)"
                [attr.aria-invalid]="flagged('siret')"
                [attr.aria-describedby]="flagged('siret') ? 'siret-error' : null"
              />
              @if (notFound()) {
                <p role="status" class="mt-1 text-xs text-muted">Entreprise introuvable dans le répertoire Sirene : saisissez vos informations.</p>
              }
              @if (flagged('siret')) {
                <p id="siret-error" role="alert" class="mt-1 text-xs text-danger">Ce SIRET n'est pas valide : vérifiez les 14 chiffres.</p>
              }
            </div>
            <div>
              <label for="legalName" class="field-label">Dénomination</label>
              <input id="legalName" type="text" class="mt-1" [formField]="fields.legalName"
                [attr.aria-invalid]="flagged('legalName')"
                [attr.aria-describedby]="flagged('legalName') ? 'legalName-error' : 'legalName-hint'"
              />
              @if (flagged('legalName')) {
                <p id="legalName-error" role="alert" class="mt-1 text-xs text-danger">La dénomination est requise.</p>
              }
              <p id="legalName-hint" class="mt-1 text-xs text-muted">Société&nbsp;: sa dénomination sociale. Entrepreneur individuel&nbsp;: votre nom suivi de «&nbsp;EI&nbsp;», par exemple «&nbsp;Margaux Dupont EI&nbsp;».</p>
            </div>
            <fieldset>
              <legend class="field-label">Adresse professionnelle</legend>
              <div class="mt-1 space-y-2">
                <div>
                  <label for="street" class="field-label">Numéro et voie</label>
                  <input id="street" type="text" class="mt-1" [formField]="fields.street"
                    [attr.aria-invalid]="flagged('street')"
                    [attr.aria-describedby]="flagged('street') ? 'street-error' : null"
                  />
                  @if (flagged('street')) {
                    <p id="street-error" role="alert" class="mt-1 text-xs text-danger">Le numéro et la voie sont requis.</p>
                  }
                </div>
                <div class="grid grid-cols-[8.5rem_1fr] gap-3">
                  <div>
                    <label for="codePostal" class="field-label whitespace-nowrap">Code postal</label>
                    <input id="codePostal" type="text" inputmode="numeric" class="mt-1" [formField]="fields.codePostal"
                      [attr.aria-invalid]="flagged('codePostal')"
                      [attr.aria-describedby]="flagged('codePostal') ? 'codePostal-error' : null"
                    />
                    @if (flagged('codePostal')) {
                      <p id="codePostal-error" role="alert" class="mt-1 text-xs text-danger">Saisissez les cinq chiffres du code postal.</p>
                    }
                  </div>
                  <div>
                    <label for="town" class="field-label">Ville</label>
                    <input id="town" type="text" class="mt-1" [formField]="fields.town"
                      [attr.aria-invalid]="flagged('town')"
                      [attr.aria-describedby]="flagged('town') ? 'town-error' : null"
                    />
                    @if (flagged('town')) {
                      <p id="town-error" role="alert" class="mt-1 text-xs text-danger">La ville est requise.</p>
                    }
                  </div>
                </div>
              </div>
            </fieldset>
            <div>
              <label for="contactEmail" class="field-label">Email de contact</label>
              <input id="contactEmail" type="email" class="mt-1" [formField]="fields.contactEmail"
                [attr.aria-invalid]="flagged('contactEmail')"
                [attr.aria-describedby]="flagged('contactEmail') ? 'contactEmail-error' : null"
              />
              @if (flagged('contactEmail')) {
                <p id="contactEmail-error" role="alert" class="mt-1 text-xs text-danger">L'email de contact est requis.</p>
              }
            </div>
            <div>
              <label for="phone" class="field-label">Téléphone</label>
              <input id="phone" type="tel" class="mt-1" [formField]="fields.phone"
                [attr.aria-invalid]="flagged('phone')"
                [attr.aria-describedby]="flagged('phone') ? 'phone-error' : 'phone-hint'"
              />
              @if (flagged('phone')) {
                <p id="phone-error" role="alert" class="mt-1 text-xs text-danger">Le téléphone est requis.</p>
              }
              <p id="phone-hint" class="mt-1 text-xs text-muted">Publié sur votre vitrine, dans vos mentions légales.</p>
            </div>
            <fieldset>
              <legend class="field-label">Statut</legend>
              <div class="mt-1 space-y-2">
                <label class="choice"><input type="radio" value="individual" [formField]="fields.structure" /> Entrepreneur individuel</label>
                <label class="choice"><input type="radio" value="company" [formField]="fields.structure" /> Société (SARL, SAS…)</label>
              </div>
            </fieldset>
            @if (fields.structure().value() === 'company') {
              <div>
                <label for="legalForm" class="field-label">Forme juridique</label>
                <input id="legalForm" type="text" class="mt-1" [formField]="fields.legalForm" placeholder="ex. SARL"
                  [attr.aria-invalid]="flagged('legalForm')"
                  [attr.aria-describedby]="flagged('legalForm') ? 'legalForm-error' : null"
                />
                @if (flagged('legalForm')) {
                  <p id="legalForm-error" role="alert" class="mt-1 text-xs text-danger">La forme juridique est requise.</p>
                }
              </div>
              <div>
                <label for="shareCapital" class="field-label">Capital social</label>
                <input id="shareCapital" type="text" class="mt-1" [formField]="fields.shareCapital" placeholder="ex. 5 000 €"
                  [attr.aria-invalid]="flagged('shareCapital')"
                  [attr.aria-describedby]="flagged('shareCapital') ? 'shareCapital-error' : null"
                />
                @if (flagged('shareCapital')) {
                  <p id="shareCapital-error" role="alert" class="mt-1 text-xs text-danger">Le capital social est requis.</p>
                }
              </div>
              <div>
                <label for="registryCity" class="field-label">Ville du greffe (RCS)</label>
                <input id="registryCity" type="text" class="mt-1" [formField]="fields.registryCity" placeholder="ex. Lyon"
                  [attr.aria-invalid]="flagged('registryCity')"
                  [attr.aria-describedby]="flagged('registryCity') ? 'registryCity-error' : null"
                />
                @if (flagged('registryCity')) {
                  <p id="registryCity-error" role="alert" class="mt-1 text-xs text-danger">La ville du greffe est requise.</p>
                }
              </div>
              <div>
                <label for="legalRepresentative" class="field-label">Représentant légal</label>
                <input id="legalRepresentative" type="text" class="mt-1" [formField]="fields.legalRepresentative"
                  [attr.aria-invalid]="flagged('legalRepresentative')"
                  [attr.aria-describedby]="flagged('legalRepresentative') ? 'legalRepresentative-error' : null"
                />
                @if (flagged('legalRepresentative')) {
                  <p id="legalRepresentative-error" role="alert" class="mt-1 text-xs text-danger">Le représentant légal est requis.</p>
                }
              </div>
            }
            <fieldset [attr.aria-describedby]="flagged('vatRegime') ? 'vatRegime-error' : null">
              <legend class="field-label">Régime de TVA</legend>
              <div class="mt-1 space-y-2">
                <label class="choice"><input type="radio" value="assujetti" [formField]="fields.vatRegime" /> Assujetti à la TVA</label>
                <label class="choice"><input type="radio" value="franchise" [formField]="fields.vatRegime" /> Franchise en base</label>
              </div>
              @if (flagged('vatRegime')) {
                <p id="vatRegime-error" role="alert" class="mt-1 text-xs text-danger">Choisissez votre régime de TVA.</p>
              }
            </fieldset>
            @if (chargesVat()) {
              <div>
                <label for="vatNumber" class="field-label">N° de TVA intracommunautaire</label>
                <input
                  id="vatNumber"
                  type="text"
                  class="mt-1"
                  [value]="vatNumber()"
                  (input)="typeVatNumber($event)"
                  [attr.aria-invalid]="flagged('vatNumber')"
                  [attr.aria-describedby]="flagged('vatNumber') ? 'vatNumber-error' : 'vatNumber-hint'"
                />
                @if (flagged('vatNumber')) {
                  <p id="vatNumber-error" role="alert" class="mt-1 text-xs text-danger">Ce numéro n'est pas valide : FR, 2 caractères, puis les 9 chiffres de votre SIREN.</p>
                } @else {
                  <p id="vatNumber-hint" class="mt-1 text-xs text-muted">Calculé à partir de votre SIRET. Corrigez-le si le vôtre est différent.</p>
                }
              </div>
            }
            <div>
              <label for="mediatorName" class="field-label">Nom du médiateur</label>
              <input id="mediatorName" type="text" class="mt-1" [formField]="fields.mediatorName"
                [attr.aria-invalid]="flagged('mediatorName')"
                [attr.aria-describedby]="flagged('mediatorName') ? 'mediatorName-error' : null"
              />
              @if (flagged('mediatorName')) {
                <p id="mediatorName-error" role="alert" class="mt-1 text-xs text-danger">Le nom du médiateur est requis.</p>
              }
            </div>
            <div>
              <label for="mediatorUrl" class="field-label">Site du médiateur</label>
              <input id="mediatorUrl" type="url" class="mt-1" [formField]="fields.mediatorUrl"
                [attr.aria-invalid]="flagged('mediatorUrl')"
                [attr.aria-describedby]="flagged('mediatorUrl') ? 'mediatorUrl-error' : null"
              />
              @if (flagged('mediatorUrl')) {
                <p id="mediatorUrl-error" role="alert" class="mt-1 text-xs text-danger">
                  @if (mediatorSiteTyped()) {
                    Saisissez une adresse web, par exemple www.cm2c.net.
                  } @else {
                    Le site du médiateur est requis.
                  }
                </p>
              }
            </div>
            @if (!mediatorNamed()) {
              <div class="rounded-card border border-line-strong bg-surface-sunk p-4 text-sm">
                <p>
                  La loi (art. L616-1 du Code de la consommation) vous oblige à proposer un médiateur de la
                  consommation à vos clients. Si vous n'en avez pas encore, abonnez-vous à l'un d'eux, pour
                  environ 50 à 100 € par an, par exemple :
                </p>
                <ul class="mt-2 list-disc pl-5">
                  @for (mediator of mediators; track mediator.name) {
                    <li><a [href]="mediator.url" target="_blank" rel="noopener" class="underline">{{ mediator.name }}</a></li>
                  }
                </ul>
              </div>
            }
          </div>

          <button type="submit" class="mt-6 flex w-full max-w-xs mx-auto justify-center">Enregistrer</button>
          @if (saveFailed()) {
            <p role="alert" class="mt-2 text-center text-xs text-danger">L'enregistrement a échoué. Vérifiez vos informations et réessayez.</p>
          }
        </form>
      }
    </mm-card>

    @if (saved()) {
      <div role="status" class="fixed inset-0 m-auto h-fit w-fit rounded-card bg-surface p-6 text-center shadow-frame">
        <div aria-hidden="true" class="mx-auto grid size-11 place-items-center rounded-full bg-brand-soft text-lg">✓</div>
        <p class="mt-3 font-bold text-ink">Mentions légales enregistrées</p>
      </div>
    }
  `,
})
export class LegalIdentityForm {
  private readonly legalIdentity = inject(LegalIdentityFacade);

  protected readonly mediators = [
    { name: 'CM2C', url: 'https://www.cm2c.net' },
    { name: 'Medicys', url: 'https://www.medicys.fr' },
    { name: 'AME', url: 'https://www.mediationconso-ame.com' },
  ];

  private readonly storefront = inject(StorefrontFacade);

  protected readonly saved = this.legalIdentity.saved;
  protected readonly saveFailed = this.legalIdentity.saveFailed;

  // What the registry finds lands over what the vendor typed, field by field. A newly
  // loaded identity, or storefront phone, starts the form over.
  private readonly model = linkedSignal({
    source: () => ({
      identity: this.legalIdentity.identity(),
      phone: this.storefront.view()?.phone ?? '',
      company: this.legalIdentity.company(),
    }),
    computation: ({ identity, phone, company }, previous): IdentityModel => {
      if (!previous || identity !== previous.source.identity || phone !== previous.source.phone) {
        return modelOf(identity, phone);
      }
      return company
        ? {
            ...previous.value,
            legalName: company.individual ? `${company.legalName} EI` : company.legalName,
            street: company.street,
            codePostal: company.codePostal,
            town: company.town,
            structure: company.individual ? 'individual' : 'company',
          }
        : previous.value;
    },
  });

  protected readonly fields = form(this.model, (path) => {
    // Trimmed, not `required`: the value objects reject a value of spaces.
    for (const field of [path.legalName, path.street, path.town, path.contactEmail, path.phone, path.vatRegime, path.mediatorName, path.mediatorUrl]) {
      validate(field, ({ value }) => (value().trim() === '' ? { kind: 'required' } : undefined));
    }
    // An EI has no capital and is its own directeur de la publication (ADR 0054).
    applyWhen(
      path,
      ({ valueOf }) => valueOf(path.structure) === 'company',
      (company) => {
        for (const field of [company.legalForm, company.shareCapital, company.registryCity, company.legalRepresentative]) {
          validate(field, ({ value }) => (value().trim() === '' ? { kind: 'required' } : undefined));
        }
      },
    );
    validate(path.mediatorUrl, ({ value }) => (value().trim() === '' || new MediatorSite(value()).isAnAddress() ? undefined : { kind: 'address' }));
    validate(path.siret, ({ value }) => (isSiret(value()) ? undefined : { kind: 'siret' }));
    validate(path.vatNumber, ({ value, valueOf }) =>
      valueOf(path.vatRegime) !== 'assujetti' || vatNumberOf(value(), valueOf(path.siret)).isOf(valueOf(path.siret)) ? undefined : { kind: 'vatNumber' },
    );
    validate(path.codePostal, ({ value }) => (/^\d{5}$/.test(value().trim()) ? undefined : { kind: 'codePostal' }));
  });

  private readonly attempt = new Attempt<IdentityModel>();

  protected flagged(name: keyof IdentityModel): boolean {
    return this.attempt.flags(this.fields[name](), (tried) => tried[name]);
  }

  protected readonly chargesVat = computed(() => this.model().vatRegime === 'assujetti');

  protected readonly vatNumber = computed(() => vatNumberOf(this.model().vatNumber, this.model().siret).grouped());

  protected readonly notFound = computed(() => this.legalIdentity.company() === null);

  protected readonly mediatorSiteTyped = computed(() => !!this.fields.mediatorUrl().value().trim());

  protected readonly mediatorNamed = computed(() => !!this.fields.mediatorName().value().trim());

  protected readonly feeds = Feeds.of(this.legalIdentity);

  constructor() {
    this.load();
  }

  protected load(): void {
    this.feeds.load();
    this.storefront.load();
  }

  protected lookUp(event: Event): void {
    const siret = groupedSiret((event.target as HTMLInputElement).value);
    this.model.update((typed) => ({ ...typed, siret }));
    if (isSiret(siret)) {
      this.legalIdentity.lookUpCompany(siret.replace(/\s/g, ''));
    }
  }

  protected typeVatNumber(event: Event): void {
    const vatNumber = new VatNumber((event.target as HTMLInputElement).value).grouped();
    this.model.update((typed) => ({ ...typed, vatNumber }));
  }

  protected submit(event: Event): void {
    event.preventDefault();
    this.attempt.record(this.fields().value());
    if (this.fields().invalid()) {
      return;
    }
    const value = this.fields().value();
    const company = value.structure === 'company';
    this.legalIdentity.save({
      siret: value.siret.replace(/\s/g, ''),
      legalName: value.legalName,
      street: value.street,
      codePostal: value.codePostal,
      town: value.town,
      contactEmail: value.contactEmail,
      phone: value.phone,
      vatRegime: value.vatRegime,
      vatNumber: value.vatRegime === 'assujetti' ? new VatNumber(this.vatNumber()).value() : null,
      mediatorName: value.mediatorName.trim(),
      mediatorUrl: new MediatorSite(value.mediatorUrl).address(),
      legalForm: company ? value.legalForm : null,
      shareCapital: company ? value.shareCapital : null,
      registryCity: company ? value.registryCity : null,
      legalRepresentative: company ? value.legalRepresentative : null,
    });
  }
}

type IdentityModel = ReturnType<typeof modelOf>;

function modelOf(identity: LegalIdentityView | null | undefined, storefrontPhone: string) {
  return {
    siret: groupedSiret(identity?.siret ?? ''),
    legalName: identity?.legalName ?? '',
    street: identity?.street ?? '',
    codePostal: identity?.codePostal ?? '',
    town: identity?.town ?? '',
    contactEmail: identity?.contactEmail ?? '',
    phone: identity?.phone ?? storefrontPhone,
    vatRegime: identity?.vatRegime ?? '',
    vatNumber: typedVatNumberOf(identity),
    mediatorName: identity?.mediatorName ?? '',
    mediatorUrl: identity?.mediatorUrl ?? '',
    structure: identity?.legalForm ? 'company' : 'individual',
    legalForm: identity?.legalForm ?? '',
    shareCapital: identity?.shareCapital ?? '',
    registryCity: identity?.registryCity ?? '',
    legalRepresentative: identity?.legalRepresentative ?? '',
  };
}

function vatNumberOf(typed: string | null, siret: string): VatNumber {
  return typed === null ? VatNumber.computedFrom(siret) : new VatNumber(typed);
}

function typedVatNumberOf(identity: LegalIdentityView | null | undefined): string | null {
  const recorded = identity?.vatNumber;
  return recorded && !new VatNumber(recorded).isComputedFrom(identity.siret) ? new VatNumber(recorded).grouped() : null;
}

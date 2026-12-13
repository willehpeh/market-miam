import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'mm-what-goes-to-stripe',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  host: { class: 'contents' },
  template: `
    <p class="mt-3 text-ink">Stripe encaisse les commandes de vos clients et vous les verse. Nous lui transmettons ce que vous nous avez déjà donné :</p>
    <ul class="mt-3 flex list-none flex-col gap-1.5 rounded-card bg-surface-sunk px-4 py-3 text-ink">
      <li class="flex items-center gap-2.5"><span aria-hidden="true" class="text-brand">✓</span>Dénomination et SIRET</li>
      <li class="flex items-center gap-2.5"><span aria-hidden="true" class="text-brand">✓</span>Adresse professionnelle</li>
      <li class="flex items-center gap-2.5"><span aria-hidden="true" class="text-brand">✓</span>E-mail et téléphone</li>
      <li class="flex items-center gap-2.5"><span aria-hidden="true" class="text-brand">✓</span>Nom et lien de votre vitrine</li>
    </ul>
    <p class="mt-3 text-sm text-ink-soft">Stripe vous demandera le reste : votre IBAN, une pièce d’identité, votre date de naissance, et votre représentant légal pour une société.</p>
    <p class="mt-3 text-sm text-ink-soft">Une erreur dans vos mentions légales ? Corrigez-la avant : ensuite, elle se corrige depuis Stripe. <a routerLink="/dashboard/legal-identity" class="font-bold text-brand">Mes mentions légales</a></p>
  `,
})
export class WhatGoesToStripe {}

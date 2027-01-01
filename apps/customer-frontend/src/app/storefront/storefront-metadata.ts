import { DOCUMENT, inject, Injectable } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { StorefrontViewModel } from './storefront-view-model';

const SITE_NAME = 'Market Miam';
// Mirrors the static <title> in index.html — the fallback when no vendor resolves.
const DEFAULT_TITLE = 'Votre marchand';
const DEFAULT_DESCRIPTION = 'Retrouvez votre traiteur de marché sur Market Miam.';

export type PageShown = { address: string; indexed: boolean; title?: string };

type Card = {
  indexed: boolean;
  pageTitle: string;
  title: string;
  description: string;
  imageUrl: string | null;
  url: string;
};

// Drives the per-vendor <title> and the Open Graph / Twitter tags that social
// crawlers read from the server-rendered <head> — one distinct card per
// subdomain. Set by StorefrontHeadEffects on each navigation and each answer, the SSR render
// pass included.
@Injectable({ providedIn: 'root' })
export class StorefrontMetadata {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);

  set(storefront: StorefrontViewModel | null, page: PageShown): void {
    this.apply(this.cardFor(storefront, page));
  }

  private cardFor(storefront: StorefrontViewModel | null, { address, indexed, title }: PageShown): Card {
    if (!storefront) {
      return { indexed, pageTitle: DEFAULT_TITLE, title: DEFAULT_TITLE, description: DEFAULT_DESCRIPTION, imageUrl: null, url: address };
    }
    if (storefront.status === 'coming-soon') {
      const name = storefront.name ?? DEFAULT_TITLE;
      return { indexed: false, pageTitle: name, title: name, description: `${name} arrive bientôt sur Market Miam.`, imageUrl: null, url: address };
    }
    return {
      indexed,
      pageTitle: title ? `${title} · ${storefront.name}` : `${storefront.name} · ${SITE_NAME}`,
      title: storefront.name,
      description: storefront.description || `Découvrez le stand de ${storefront.name} et ses prochains marchés sur Market Miam.`,
      imageUrl: storefront.socialImageUrl,
      url: address,
    };
  }

  private apply(card: Card): void {
    if (card.indexed) {
      this.meta.removeTag('name="robots"');
    } else {
      this.meta.updateTag({ name: 'robots', content: 'noindex' });
    }
    this.title.setTitle(card.pageTitle);
    // og:url is what a share preview reads; rel=canonical is what a crawler indexes on.
    // Both pages carry the same card, so without this they compete for one entry.
    this.setCanonical(card.url);
    this.meta.updateTag({ property: 'og:site_name', content: SITE_NAME });
    this.meta.updateTag({ property: 'og:type', content: 'website' });
    this.meta.updateTag({ property: 'og:locale', content: 'fr_FR' });
    this.meta.updateTag({ property: 'og:url', content: card.url });
    this.meta.updateTag({ property: 'og:title', content: card.title });
    this.meta.updateTag({ name: 'twitter:title', content: card.title });
    this.meta.updateTag({ name: 'description', content: card.description });
    this.meta.updateTag({ property: 'og:description', content: card.description });
    this.meta.updateTag({ name: 'twitter:description', content: card.description });

    if (card.imageUrl) {
      this.meta.updateTag({ property: 'og:image', content: card.imageUrl });
      this.meta.updateTag({ property: 'og:image:width', content: '1200' });
      this.meta.updateTag({ property: 'og:image:height', content: '630' });
      this.meta.updateTag({ property: 'og:image:alt', content: card.title });
      this.meta.updateTag({ name: 'twitter:image', content: card.imageUrl });
      this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
    } else {
      this.meta.updateTag({ name: 'twitter:card', content: 'summary' });
      for (const selector of ['property="og:image"', 'property="og:image:width"', 'property="og:image:height"', 'property="og:image:alt"', 'name="twitter:image"']) {
        this.meta.removeTag(selector);
      }
    }
  }

  // Meta covers <meta> only, so the canonical <link> is placed by hand — found-or-created
  // so a re-render updates the href instead of stacking a second tag.
  private setCanonical(url: string): void {
    const head = this.document.head;
    const existing = head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    const link = existing ?? head.appendChild(this.document.createElement('link'));
    link.setAttribute('rel', 'canonical');
    link.setAttribute('href', url);
  }
}

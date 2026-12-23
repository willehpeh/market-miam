import { PublishedStorefront } from './storefronts';

export const published = (name: string): PublishedStorefront => ({
  status: 'published',
  name,
  description: '',
  phone: '',
  coverPhoto: null,
  items: [],
  cartePricesVisible: true,
  upcomingMarkets: [],
  editeur: null,
});

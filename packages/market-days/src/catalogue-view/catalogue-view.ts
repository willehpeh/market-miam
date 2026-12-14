export type CatalogueViewVariant = { id?: string; name: string; description: string; price: number };

export type CatalogueViewItem = {
  itemId: string;
  name: string;
  description: string;
  price?: number;
  imageReference: string;
  variants?: CatalogueViewVariant[];
  // Codes of the 14 (INCO 1169/2011 Annex II). Null is undeclared, which is not "none".
  allergens: string[] | null;
  vatBasisPoints?: number;
};

export type CatalogueView = {
  items: CatalogueViewItem[];
  usualVatBasisPoints?: number;
};

// Stub storefront API. Usage: node stub-api.mjs [port]  (default 3000). No dependencies.
import { createServer } from 'node:http';

const port = Number(process.argv[2] ?? process.env.STUB_PORT ?? 3000);
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
const weekday = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Paris', weekday: 'short' }).format(new Date()).slice(0, 3).toUpperCase();

const items = [
  { itemId: 'item-1', name: 'Bœuf bourguignon', description: 'Mijoté au vin rouge pendant six heures.', price: 1300, imageReference: 'sample', allergens: ['gluten', 'celery'] },
  { itemId: 'item-2', name: 'Tarte tatin', description: 'Pommes caramélisées, pâte feuilletée.', price: 650, imageReference: 'sample', allergens: ['gluten', 'milk', 'eggs'] },
  { itemId: 'item-3', name: 'Samoussas', description: 'Pliés à la main chaque matin, farce de bœuf aux épices douces, coriandre fraîche et oignons nouveaux. Servis tièdes avec notre sauce pimentée maison.', imageReference: 'sample', allergens: ['gluten', 'celery'], variants: [{ id: 'six', name: '6 pièces', description: 'Pour une petite faim', price: 600 }, { id: 'twelve', name: '12 pièces', description: 'À partager à deux', price: 1100 }, { id: 'tray', name: 'Plateau de 30', description: 'Pour un apéritif', price: 2500 }] },
];
const storefront = {
  status: 'published',
  name: 'Chez Acme Traiteur',
  description: 'Cuisine de marché faite maison.',
  phone: '0102030405',
  coverPhoto: null,
  items,
  cartePricesVisible: true,
  upcomingMarkets: [{
    marketId: 'market-1', date: today, weekday, marketName: 'Marché des Lices',
    startTime: '08:00', endTime: '13:00', street: 'Place des Lices', town: 'Rennes',
    cancelled: false, inProgress: true, items, soldOutItemIds: [], soldOutVariantIds: {},
  }, ...(process.env.STUB_LATER_MARKET ? [{
    marketId: 'market-2', date: '2099-01-06', weekday: 'TUE', marketName: 'Marché Sainte-Thérèse',
    startTime: '07:30', endTime: '12:30', street: 'Place Sainte-Thérèse', town: 'Rennes',
    cancelled: false, inProgress: false, items, soldOutItemIds: [], soldOutVariantIds: {},
  }] : [])],
  editeur: process.env.STUB_NO_EDITEUR ? null : {
    legalName: 'Acme Traiteur', address: '1 place des Lices, 35000 Rennes', siret: '73282932000074',
    contactEmail: 'contact@acme.test', phone: '02 99 00 00 00', publicationDirector: 'Alice Acme', vatRegime: 'franchise',
    vatNumber: null, company: null, mediator: { name: 'CM2C', url: 'https://www.cm2c.net' },
  },
};

let counter = 0;
const server = createServer((req, res) => {
  const path = req.url.split('?')[0];
  let status = 404, body = { error: 'not found' };
  if (req.method === 'GET' && path === '/api/public/storefront/acme') { status = 200; body = storefront; }
  else if (req.method === 'GET' && path === '/api/public/storefront/acme/ordering') { status = 200; body = { canTakePayments: true }; }
  else if (req.method === 'POST' && path === '/api/public/storefront/acme/checkout') { status = 200; body = { url: `http://localhost:${port}/stripe-checkout` }; }
  else if (req.method === 'OPTIONS') { status = 204; body = null; }
  counter += 1;
  let sent = '';
  req.on('data', (chunk) => { sent += chunk; });
  req.on('end', () => {
    console.log(`[stub] #${counter} ${req.method} ${req.url} -> ${status}${sent ? ` ${sent}` : ''}`);
    const origin = req.headers.origin;
    const cors = origin && /^http:\/\/([a-z0-9-]+\.)?localhost:\d+$/.test(origin)
      ? { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type' }
      : {};
    if (req.method === 'GET' && path === '/stripe-checkout') {
      res.writeHead(200, { 'content-type': 'text/html' });
      res.end('<!doctype html><title>Stripe Checkout (stub)</title><h1>Stripe Checkout (stub)</h1>');
      return;
    }
    res.writeHead(status, { 'content-type': 'application/json', ...cors });
    res.end(body === null ? '' : JSON.stringify(body));
  });
});
server.listen(port, () => console.log(`[stub] listening on ${port}, market date ${today} (${weekday})`));
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => server.close(() => process.exit(0)));

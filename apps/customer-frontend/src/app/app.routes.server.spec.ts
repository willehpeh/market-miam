import { RenderMode } from '@angular/ssr';
import { serverRoutes } from './app.routes.server';

describe('server routes', () => {
  it.each(['panier', 'commande/**'])('renders %s in the browser only, as it belongs to one customer and asks the api again', (path) => {
    expect(serverRoutes.find((route) => route.path === path)?.renderMode).toBe(RenderMode.Client);
  });
});

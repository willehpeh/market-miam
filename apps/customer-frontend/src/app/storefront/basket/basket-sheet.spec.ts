import { Euros } from '../../core/euros';
import { FlatPrice, PricePerVariant } from '../items/dish-price';
import { screen } from '@testing-library/angular';
import { storefrontOf } from '../fake.storefront.facade';
import { BasketFacade } from './basket.facade';
import { basketFor, FakeBasketFacade } from './fake.basket.facade';
import { FakeOrderingFacade } from '../ordering/fake.ordering.facade';
import { StorefrontViewModel } from '../storefront-view-model';
import { BasketSheetObject } from './basket-sheet.page-object';

const PIZZA_FORMATS = [
  { id: 'margherita-id', name: 'Margherita', description: '', price: Euros.ofCents(900) },
  { id: 'pepperoni-id', name: 'Pepperoni', description: '', price: Euros.ofCents(1200) },
];

const CHEZ_MARIE: Extract<StorefrontViewModel, { status: 'published' }> = {
  status: 'published',
  editeur: null,
  vatExempt: false,
  name: 'Chez Marie',
  description: 'Cuisine de marché',
  phone: '0102030405',
  coverReference: null,
  socialImageUrl: null,
  items: [],
  upcomingMarkets: [
    {
      marketId: 'belleville',
      date: '2026-06-23',
      weekday: 'mar.',
      day: '23',
      month: 'juin',
      marketName: 'Marché de Belleville',
      hours: '7h – 14h30',
      address: 'Boulevard de Belleville, 75011 Paris',
      cancelled: false,
      inProgress: true, place: '', closesAt: '', town: '', fullDate: '', opensToday: false,
      items: [
        { itemId: 'bourguignon', name: 'Bœuf bourguignon', description: '', allergens: '', photo: null, price: new FlatPrice(Euros.ofCents(1300)) },
        { itemId: 'tatin', name: 'Tarte tatin', description: '', allergens: '', photo: null, price: new FlatPrice(Euros.ofCents(650)) },
        {
          itemId: 'pizza',
          name: 'Pizza',
          description: '',
          allergens: '',
          photo: null,
          price: new PricePerVariant(PIZZA_FORMATS),
          variants: PIZZA_FORMATS,
        },
      ],
    },
  ],
};

const BOURGUIGNON_SOLD_OUT: StorefrontViewModel = {
  ...CHEZ_MARIE,
  upcomingMarkets: CHEZ_MARIE.upcomingMarkets.map((market) => ({
    ...market,
    items: market.items.map((item) => ({ ...item, soldOut: item.itemId === 'bourguignon' })),
  })),
};

describe('BasketSheet', () => {
  function open(
    view: StorefrontViewModel | null,
    basket: BasketFacade = new FakeBasketFacade(),
    ordering = new FakeOrderingFacade(true),
  ): Promise<BasketSheetObject> {
    return BasketSheetObject.render({ storefront: storefrontOf(view), basket, ordering });
  }

  it("lists each dish added, priced l'unité and in total", async () => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'bourguignon', quantity: 2 });
    basket.add({ itemId: 'tatin', quantity: 1 });

    const page = await open(CHEZ_MARIE, basket);

    expect(page.line('Bœuf bourguignon')).toHaveTextContent("13,00 € l'unité");
    expect(page.line('Bœuf bourguignon')).toHaveTextContent('26,00 €');
    expect(page.line('Tarte tatin')).toHaveTextContent("6,50 € l'unité");
    expect(screen.queryByText('Votre panier est vide.')).not.toBeInTheDocument();
  });

  it('raises a line and its total with +', async () => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'bourguignon', quantity: 2 });
    const page = await open(CHEZ_MARIE, basket);

    page.increaseQuantityOf('Bœuf bourguignon');

    expect(page.quantityOf('Bœuf bourguignon')).toHaveTextContent('3');
    expect(page.line('Bœuf bourguignon')).toHaveTextContent('39,00 €');
  });

  it("raises a format's line and its total with +", async () => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'pizza', quantity: 1, variantId: 'margherita-id' });
    const page = await open(CHEZ_MARIE, basket);

    page.increaseQuantityOf('Pizza · Margherita');

    expect(page.line('Pizza · Margherita')).toHaveTextContent('18,00 €');
  });

  it('leaves a line unchanged and alerts when + would take the basket over its cap', async () => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'bourguignon', quantity: 9 });
    const page = await open(CHEZ_MARIE, basket);

    page.increaseQuantityOf('Bœuf bourguignon');

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(page.quantityOf('Bœuf bourguignon')).toHaveTextContent('9');
  });

  it("warns, before a line's + is pressed, that raising it would take the basket over its cap", async () => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'bourguignon', quantity: 9 });

    const page = await open(CHEZ_MARIE, basket);

    expect(page.increaseButtonOf('Bœuf bourguignon')).toHaveAccessibleDescription();
  });

  it('warns again without alerting once the basket comes back to its cap', async () => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'bourguignon', quantity: 9 });
    const page = await open(CHEZ_MARIE, basket);
    page.increaseQuantityOf('Bœuf bourguignon').decreaseQuantityOf('Bœuf bourguignon');

    page.increaseQuantityOf('Bœuf bourguignon');

    expect(page.increaseButtonOf('Bœuf bourguignon')).toHaveAccessibleDescription();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('removes a line with the bin that takes the place of − at 1', async () => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'bourguignon', quantity: 2 });
    basket.add({ itemId: 'tatin', quantity: 1 });
    const page = await open(CHEZ_MARIE, basket);

    page.removeFromBasket('Tarte tatin');

    expect(page.queryLine('Tarte tatin')).not.toBeInTheDocument();
    expect(page.line('Bœuf bourguignon')).toBeInTheDocument();
  });

  it('marks a dish sold out since it was added Épuisé, and takes it out with Retirer', async () => {
    const basket = basketFor(BOURGUIGNON_SOLD_OUT);
    basket.add({ itemId: 'bourguignon', quantity: 1 });
    const page = await open(BOURGUIGNON_SOLD_OUT, basket);

    expect(page.line('Bœuf bourguignon')).toHaveTextContent('Épuisé');
    page.withdraw('Bœuf bourguignon');
    expect(page.queryLine('Bœuf bourguignon')).not.toBeInTheDocument();
  });

  it('says a dish in the basket has sold out, and asks for it to be taken out before ordering', async () => {
    const basket = basketFor(BOURGUIGNON_SOLD_OUT);
    basket.add({ itemId: 'bourguignon', quantity: 1 });

    await open(BOURGUIGNON_SOLD_OUT, basket);

    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('says a dish no longer on the menu has been taken out of the basket', async () => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'bourguignon', quantity: 1 });
    basket.add({ itemId: 'tatin', quantity: 1 });
    basket.menuChangesTo(CHEZ_MARIE.upcomingMarkets[0].items.filter((item) => item.itemId !== 'bourguignon'));

    await open(CHEZ_MARIE, basket);

    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('asks for the CGV to be accepted when Commander is pressed with the box unticked, and checks nothing out', async () => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'bourguignon', quantity: 1 });
    const ordering = new FakeOrderingFacade(true);
    const page = await open(CHEZ_MARIE, basket, ordering);

    page.order();

    expect(screen.queryByText('Acceptez les CGV pour commander.')).toBeInTheDocument();
    expect(ordering.checkOuts()).toBe(0);
  });

  it('brings the customer to the CGV box when Commander is pressed with it unticked', async () => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'bourguignon', quantity: 1 });
    const page = await open(CHEZ_MARIE, basket);

    page.order();

    expect(page.termsBox()).toHaveFocus();
  });

  it('checks out once the CGV are accepted and Commander is pressed', async () => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'bourguignon', quantity: 1 });
    const ordering = new FakeOrderingFacade(true);
    const page = await open(CHEZ_MARIE, basket, ordering);

    page.acceptTerms().order();

    expect(ordering.checkOuts()).toBe(1);
  });

  it('checks out under the name typed for the vendor', async () => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'bourguignon', quantity: 1 });
    const ordering = new FakeOrderingFacade(true);
    const page = await open(CHEZ_MARIE, basket, ordering);

    page.nameAs('Marie').acceptTerms().order();

    expect(ordering.checkedOutUnder()).toEqual(['Marie']);
  });

  it('gives the basket the first name as it is typed', async () => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'bourguignon', quantity: 1 });
    const page = await open(CHEZ_MARIE, basket);

    page.nameAs('Léa');

    expect(basket.customerName()).toBe('Léa');
  });

  it('opens on the first name in the basket, the CGV box unticked', async () => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'bourguignon', quantity: 1 });
    basket.nameCustomer('Léa');

    const page = await open(CHEZ_MARIE, basket);

    expect(page.nameField()).toHaveValue('Léa');
    expect(page.termsBox()).not.toBeChecked();
  });

  it('leads to the privacy policy from what describes the name field, with no box to tick but the CGV', async () => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'bourguignon', quantity: 1 });
    const page = await open(CHEZ_MARIE, basket);

    const description = document.getElementById(page.nameField().getAttribute('aria-describedby') ?? '');

    expect(description?.querySelector('a')).toHaveAttribute('href', '/confidentialite');
    expect(screen.getAllByRole('checkbox')).toEqual([page.termsBox()]);
  });

  it('lets no more than 50 characters be typed for the name', async () => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'bourguignon', quantity: 1 });
    const page = await open(CHEZ_MARIE, basket);

    expect(page.nameField()).toHaveAttribute('maxlength', '50');
  });

  it('says the order could not be sent when the connection is lost', async () => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'bourguignon', quantity: 1 });
    const ordering = new FakeOrderingFacade(true).loseTheConnection();
    const page = await open(CHEZ_MARIE, basket, ordering);

    page.acceptTerms().order();

    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it.each([
    ['payments are unavailable', (ordering: FakeOrderingFacade) => ordering.loseItsPayments()],
    ['the server is at fault', (ordering: FakeOrderingFacade) => ordering.breakDown()],
  ])('says the order could not be sent when %s', async (_cause, trouble) => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'bourguignon', quantity: 1 });
    const page = await open(CHEZ_MARIE, basket, trouble(new FakeOrderingFacade(true)));

    page.acceptTerms().order();

    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('says the vendor cannot take the order for now when Ordering refuses it', async () => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'bourguignon', quantity: 1 });
    const ordering = new FakeOrderingFacade(true).refuseTheOrder('not-taking-orders');
    const page = await open(CHEZ_MARIE, basket, ordering);

    page.acceptTerms().order();

    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('disables Commander while online orders are paused, described by when they resume', async () => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'bourguignon', quantity: 1 });
    const page = await open(CHEZ_MARIE, basket, new FakeOrderingFacade(true).pauseOnlineOrders({ resumesAt: '11h20', lastsToTheClose: false }));

    expect(page.orderButton()).toBeDisabled();
    expect(page.orderButton()).toHaveAccessibleDescription(/11h20/);
  });

  it('says, once a pause lasts to the market’s close, that the stall is still at the market and until when, Commander still disabled', async () => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'bourguignon', quantity: 1 });
    const page = await open(CHEZ_MARIE, basket, new FakeOrderingFacade(true).pauseOnlineOrders({ resumesAt: '13h', lastsToTheClose: true }));

    expect(page.orderButton()).toBeDisabled();
    expect(page.orderButton()).toHaveAccessibleDescription(new RegExp(`${CHEZ_MARIE.name}.*13h`));
  });

  it('pins the pause’s note with the button it describes', async () => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'bourguignon', quantity: 1 });
    const page = await open(CHEZ_MARIE, basket, new FakeOrderingFacade(true).pauseOnlineOrders({ resumesAt: '11h20', lastsToTheClose: false }));

    expect(page.pinsWhatDescribesTheOrderButton()).toBe(true);
  });

  it('disables Commander while online orders are paused until resumed, described with no time', async () => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'bourguignon', quantity: 1 });
    const page = await open(CHEZ_MARIE, basket, new FakeOrderingFacade(true).pauseOnlineOrders({ resumesAt: null, lastsToTheClose: false }));

    expect(page.orderButton()).toBeDisabled();
    expect(page.orderButton()).toHaveAccessibleDescription(/^\D+$/);
  });

  it('checks nothing out when Commander is pressed while online orders are paused', async () => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'bourguignon', quantity: 1 });
    const ordering = new FakeOrderingFacade(true).pauseOnlineOrders({ resumesAt: '11h20', lastsToTheClose: false });
    const page = await open(CHEZ_MARIE, basket, ordering);

    page.acceptTerms().order();

    expect(ordering.checkOuts()).toBe(0);
  });

  it('says the pause rather than the refusal once Ordering refused the order as paused', async () => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'bourguignon', quantity: 1 });
    const ordering = new FakeOrderingFacade(true).refuseTheOrder('paused');
    const page = await open(CHEZ_MARIE, basket, ordering);
    page.acceptTerms().order();

    ordering.pauseOnlineOrders({ resumesAt: '11h20', lastsToTheClose: false });
    page.detectChanges();

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(page.orderButton()).toHaveAccessibleDescription(/11h20/);
  });

  it('says there is no right of withdrawal before the order', async () => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'bourguignon', quantity: 1 });

    const page = await open(CHEZ_MARIE, basket);

    expect(page.termsBox()).toHaveAccessibleDescription();
  });

  it('checks nothing out while a dish in the basket is sold out', async () => {
    const basket = basketFor(BOURGUIGNON_SOLD_OUT);
    basket.add({ itemId: 'bourguignon', quantity: 1 });
    basket.add({ itemId: 'tatin', quantity: 1 });
    const ordering = new FakeOrderingFacade(true);
    const page = await open(BOURGUIGNON_SOLD_OUT, basket, ordering);

    page.acceptTerms().order();

    expect(ordering.checkOuts()).toBe(0);
  });

  it('says how ordering goes, step by step, in what describes the order button', async () => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'bourguignon', quantity: 1 });

    const page = await open(CHEZ_MARIE, basket);

    expect(page.stepsOfOrdering()).toHaveLength(4);
    expect(page.orderButton()).toHaveAccessibleDescription();
  });

  it('pins the order button under the sheet, naming the total', async () => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'bourguignon', quantity: 2 });

    const page = await open(CHEZ_MARIE, basket);

    expect(page.pinnedButtons().map((button) => button.textContent)).toEqual([expect.stringContaining('26,00 €')]);
  });

  it('shows the total TTC of every line', async () => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'bourguignon', quantity: 2 });
    basket.add({ itemId: 'tatin', quantity: 1 });

    const page = await open(CHEZ_MARIE, basket);

    expect(page.total()).toHaveTextContent('32,50 €');
  });

  it('leaves a dish that has sold out out of the total', async () => {
    const basket = basketFor(BOURGUIGNON_SOLD_OUT);
    basket.add({ itemId: 'bourguignon', quantity: 2 });
    basket.add({ itemId: 'tatin', quantity: 1 });

    const page = await open(BOURGUIGNON_SOLD_OUT, basket);

    expect(page.total()).toHaveTextContent('6,50 €');
  });

  it('says VAT does not apply under the franchise en base', async () => {
    const underTheFranchise: StorefrontViewModel = { ...CHEZ_MARIE, vatExempt: true };
    const basket = basketFor(underTheFranchise);
    basket.add({ itemId: 'bourguignon', quantity: 1 });

    await open(underTheFranchise, basket);

    expect(screen.getByText('TVA non applicable, art. 293 B du CGI.')).toBeInTheDocument();
  });

  it('says nothing of VAT for a vendor registered for it', async () => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'bourguignon', quantity: 1 });

    await open(CHEZ_MARIE, basket);

    expect(screen.queryByText(/TVA non applicable/)).not.toBeInTheDocument();
  });
});

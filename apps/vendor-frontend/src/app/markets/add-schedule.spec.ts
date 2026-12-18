import { screen } from '@testing-library/angular';
import { AddSchedulePageObject } from './add-schedule.page-object';
import { FakeMarketScheduleFacade, schedulesOf } from './fake.market-schedule.facade';
import { MarketScheduleView } from './market-schedules';
import { FakeOrdersFacade } from '../orders/fake.orders.facade';
import { listedOrder } from '../orders/listed-order.builder';

describe('AddSchedule', () => {
  it('offers a cancel route back to the calendar', async () => {
    const page = await AddSchedulePageObject.render();

    expect(page.cancelLink()).toHaveAttribute('href', '/dashboard/markets');
  });

  it('disables the one-off frequency for now', async () => {
    const page = await AddSchedulePageObject.render();

    expect(page.oneOffButton()).toBeDisabled();
  });

  it('lets the vendor press Ajouter before the market is complete, saying nothing under it', async () => {
    const page = await AddSchedulePageObject.render();

    expect(page.addButton()).toBeEnabled();
    expect(page.addButton()).not.toHaveAttribute('aria-describedby');
  });

  it('adds a time row with default hours when a day is picked', async () => {
    const page = await AddSchedulePageObject.render();

    page.pickDay('mardi');

    expect(page.startTimeField('mardi')).toHaveValue('08:00');
    expect(page.endTimeField('mardi')).toHaveValue('13:00');
  });

  it('removes the time row when the day is unpicked', async () => {
    const page = await AddSchedulePageObject.render();

    page.pickDay('mardi').unpickDay('mardi');

    expect(page.queryStartTimeField('mardi')).toBeNull();
  });

  it("shows each day's initial on its button", async () => {
    const page = await AddSchedulePageObject.render();

    const week = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

    expect(week.map((day) => page.initialOn(day))).toEqual(['L', 'M', 'M', 'J', 'V', 'S', 'D']);
  });

  it("titles a picked day's hours with the day's first three letters", async () => {
    const page = await AddSchedulePageObject.render();

    page.pickDay('mercredi');

    expect(page.hoursTitle('mercredi')).toBe('Mer');
  });

  it('registers the schedule, omitting empty optionals and defaulting weekly', async () => {
    const markets = new FakeMarketScheduleFacade();
    const page = await AddSchedulePageObject.render({ markets });
    page.enterName('Marché de Monplaisir').enterPostalCode('69008').enterTown('Lyon').pickDay('mardi');

    page.add();

    expect(markets.registered).toEqual({
      market: { name: 'Marché de Monplaisir', codePostal: '69008', town: 'Lyon' },
      days: [{ day: 'TUE', startTime: '08:00', endTime: '13:00' }],
      frequency: { weeks: 1 },
    });
  });

  it('carries address, pitch and multiple days in weekday order', async () => {
    const markets = new FakeMarketScheduleFacade();
    const page = await AddSchedulePageObject.render({ markets });
    page
      .enterName('Marché de Monplaisir')
      .enterPostalCode('69008')
      .enterTown('Lyon')
      .enterAddress('Place du Prado')
      .enterPitch('Allée centrale, stand 24')
      .pickDay('jeudi')
      .pickDay('mardi');

    page.add();

    expect(markets.registered).toEqual({
      market: {
        name: 'Marché de Monplaisir',
        streetAddress: 'Place du Prado',
        codePostal: '69008',
        town: 'Lyon',
        pitch: 'Allée centrale, stand 24',
      },
      days: [
        { day: 'TUE', startTime: '08:00', endTime: '13:00' },
        { day: 'THU', startTime: '08:00', endTime: '13:00' },
      ],
      frequency: { weeks: 1 },
    });
  });

  it('registers what the vendor typed without its stray spaces', async () => {
    const markets = new FakeMarketScheduleFacade();
    const page = await AddSchedulePageObject.render({ markets });
    page.enterName('  Marché de Monplaisir ').enterPostalCode(' 69008 ').enterTown(' Lyon ').pickDay('mardi');

    page.add();

    expect(markets.registered?.market).toEqual({ name: 'Marché de Monplaisir', codePostal: '69008', town: 'Lyon' });
  });

  it('will not register a postal code of four digits', async () => {
    const markets = new FakeMarketScheduleFacade();
    const page = await AddSchedulePageObject.render({ markets });
    page.enterName('Marché de Monplaisir').enterPostalCode('6900').enterTown('Lyon').pickDay('mardi');

    page.add();

    expect(markets.registered).toBeUndefined();
  });

  it('will not register a market with no name', async () => {
    const markets = new FakeMarketScheduleFacade();
    const page = await AddSchedulePageObject.render({ markets });
    page.enterPostalCode('69008').enterTown('Lyon').pickDay('mardi');

    page.add();

    expect(markets.registered).toBeUndefined();
  });

  it('will not register a day that closes as it opens', async () => {
    const markets = new FakeMarketScheduleFacade();
    const page = await AddSchedulePageObject.render({ markets });
    page.enterName('Marché de Monplaisir').enterPostalCode('69008').enterTown('Lyon').pickDay('mardi');

    page.enterEndTime('mardi', '08:00').add();

    expect(markets.registered).toBeUndefined();
  });

  it('flags the name when the vendor tries to add without one', async () => {
    const page = await AddSchedulePageObject.render();

    page.add();

    expect(page.nameField()).toHaveAttribute('aria-invalid', 'true');
    expect(page.nameField()).toHaveAccessibleDescription('Le nom du marché est requis.');
  });

  it('flags the town when the vendor tries to add without one, registering nothing', async () => {
    const markets = new FakeMarketScheduleFacade();
    const page = await AddSchedulePageObject.render({ markets });

    page.enterName('Marché de Monplaisir').enterPostalCode('69008').pickDay('mardi').add();

    expect(page.townField()).toHaveAttribute('aria-invalid', 'true');
    expect(page.townField()).toHaveAccessibleDescription('La ville est requise.');
    expect(markets.registered).toBeUndefined();
  });

  it('flags a postal code that is not five digits when the vendor tries to add', async () => {
    const page = await AddSchedulePageObject.render();

    page.enterName('Marché de Monplaisir').enterPostalCode('69').enterTown('Lyon').pickDay('mardi').add();

    expect(page.postalCodeInput()).toHaveAttribute('aria-invalid', 'true');
    expect(page.postalCodeInput()).toHaveAccessibleDescription('Code postal à 5 chiffres.');
  });

  it('stops flagging the postal code once the vendor changes it, until they try again', async () => {
    const page = await AddSchedulePageObject.render();
    page.enterName('Marché de Monplaisir').enterPostalCode('69').enterTown('Lyon').pickDay('mardi').add();

    page.enterPostalCode('690');

    expect(page.postalCodeInput()).not.toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByText('Code postal à 5 chiffres.')).not.toBeInTheDocument();
  });

  it('asks for a day when the vendor tries to add without one, registering nothing', async () => {
    const markets = new FakeMarketScheduleFacade();
    const page = await AddSchedulePageObject.render({ markets });

    page.enterName('Marché de Monplaisir').enterPostalCode('69008').enterTown('Lyon').add();

    expect(screen.getByRole('alert')).toHaveTextContent('Choisissez au moins un jour.');
    expect(markets.registered).toBeUndefined();
  });

  it('stops asking for a day once the vendor picks one', async () => {
    const page = await AddSchedulePageObject.render();
    page.enterName('Marché de Monplaisir').enterPostalCode('69008').enterTown('Lyon').add();

    page.pickDay('mardi');

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('flags an empty time when the vendor tries to add', async () => {
    const page = await AddSchedulePageObject.render();

    page.enterName('Marché de Monplaisir').enterPostalCode('69008').enterTown('Lyon').pickDay('mardi')
      .clearEndTime('mardi').add();

    expect(page.endTimeField('mardi')).toHaveAttribute('aria-invalid', 'true');
    expect(page.endTimeField('mardi')).toHaveAccessibleDescription('Complétez les horaires de chaque jour.');
    expect(page.startTimeField('mardi')).not.toHaveAttribute('aria-invalid', 'true');
  });

  it('flags a closing time before the opening when the vendor tries to add', async () => {
    const page = await AddSchedulePageObject.render();

    page.enterName('Marché de Monplaisir').enterPostalCode('69008').enterTown('Lyon').pickDay('mardi')
      .enterEndTime('mardi', '07:00').add();

    expect(page.endTimeField('mardi')).toHaveAttribute('aria-invalid', 'true');
    expect(page.endTimeField('mardi')).toHaveAccessibleDescription('Une fermeture ne peut pas précéder son ouverture.');
    expect(page.startTimeField('mardi')).not.toHaveAttribute('aria-invalid', 'true');
  });

  it('stops flagging the hours once the vendor changes them, until they try again', async () => {
    const page = await AddSchedulePageObject.render();
    page.enterName('Marché de Monplaisir').enterPostalCode('69008').enterTown('Lyon').pickDay('mardi')
      .enterEndTime('mardi', '07:00').add();

    page.enterEndTime('mardi', '07:30');

    expect(page.endTimeField('mardi')).not.toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('leaves the fields it cannot take unflagged until the vendor tries to add', async () => {
    const page = await AddSchedulePageObject.render();

    page.leaveName().enterPostalCode('69').leavePostalCode().leaveTown();

    expect(page.nameField()).not.toHaveAttribute('aria-invalid', 'true');
    expect(page.postalCodeInput()).not.toHaveAttribute('aria-invalid', 'true');
    expect(page.townField()).not.toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('offers the new-market form without waiting for the calendar', async () => {
    const markets = new FakeMarketScheduleFacade();
    markets.loading.set(true);
    const page = await AddSchedulePageObject.render({ markets });

    expect(page.nameField()).toBeInTheDocument();
  });

  it('will not register when a day closes before it opens', async () => {
    const markets = new FakeMarketScheduleFacade();
    const page = await AddSchedulePageObject.render({ markets });
    page.enterName('Marché de Monplaisir').enterPostalCode('69008').enterTown('Lyon').pickDay('mardi');

    page.enterEndTime('mardi', '07:00').add();

    expect(markets.registered).toBeUndefined();
  });

  // A day with no closing time never ends: it hides the next day from the vendor's menu
  // card until midnight, and lists a packed-up market to customers all evening.
  it('will not register a day with no closing time', async () => {
    const markets = new FakeMarketScheduleFacade();
    const page = await AddSchedulePageObject.render({ markets });
    page.enterName('Marché de Monplaisir').enterPostalCode('69008').enterTown('Lyon').pickDay('mardi');

    page.clearEndTime('mardi').add();

    expect(markets.registered).toBeUndefined();
  });

  it('will not register a day with no opening time', async () => {
    const markets = new FakeMarketScheduleFacade();
    const page = await AddSchedulePageObject.render({ markets });
    page.enterName('Marché de Monplaisir').enterPostalCode('69008').enterTown('Lyon').pickDay('mardi');

    page.clearStartTime('mardi').add();

    expect(markets.registered).toBeUndefined();
  });

  describe('editing an existing schedule', () => {
    const existing: MarketScheduleView = {
      scheduleId: 'schedule-1',
      marketId: 'market-1',
      market: { name: 'Marché de Belleville', streetAddress: 'Bd de Belleville', codePostal: '75011', town: 'Paris', pitch: 'B12' },
      startDate: '2026-07-15',
      days: [{ day: 'TUE', startTime: '07:00', endTime: '14:30' }],
      frequency: { weeks: 1 },
    };

    const ordersAt = (marketId: string) => {
      const orders = new FakeOrdersFacade();
      orders.holding(marketId, [listedOrder({ number: 12, state: 'paid' }), listedOrder({ orderId: 'o14', number: 14 })]);
      return orders;
    };

    it('reads today’s orders at its market, naming them under Enregistrer', async () => {
      const page = await AddSchedulePageObject.render({ markets: schedulesOf(existing), orders: ordersAt('market-1'), scheduleId: 'schedule-1' });

      expect(page.saveButton()).toHaveAccessibleDescription(/n°\s14.*n°\s12/);
    });

    it('greys out Enregistrer while today’s list there isn’t clear, offering the vendor’s Stripe', async () => {
      const page = await AddSchedulePageObject.render({ markets: schedulesOf(existing), orders: ordersAt('market-1'), scheduleId: 'schedule-1' });

      expect(page.saveButton()).toBeDisabled();
      expect(page.querySaveStripeButton()).toBeInTheDocument();
    });

    it('leaves Enregistrer live while only another market holds orders today', async () => {
      const page = await AddSchedulePageObject.render({ markets: schedulesOf(existing), orders: ordersAt('market-2'), scheduleId: 'schedule-1' });

      expect(page.saveButton()).toBeEnabled();
    });

    it('leaves a new schedule free to be added whatever is listed today', async () => {
      const page = await AddSchedulePageObject.render({ markets: schedulesOf(existing), orders: ordersAt('market-1') });

      expect(page.addButton()).toBeEnabled();
    });

    it('pre-fills the form from the schedule and labels it as an edit', async () => {
      const page = await AddSchedulePageObject.render({ markets: schedulesOf(existing), scheduleId: 'schedule-1' });

      expect(screen.getByText(/modifier le marché/i)).toBeVisible();
      expect(page.nameField()).toHaveValue('Marché de Belleville');
      expect(page.townField()).toHaveValue('Paris');
      expect(page.dayButton('mardi')).toHaveAttribute('aria-pressed', 'true');
      expect(page.startTimeField('mardi')).toHaveValue('07:00');
      expect(page.endTimeField('mardi')).toHaveValue('14:30');
    });

    // The cold direct-nav the route guard used to cover: the screen waits for the market
    // it names rather than rendering an empty form a save would write back over it.
    function stillLoading(): FakeMarketScheduleFacade {
      const markets = new FakeMarketScheduleFacade();
      markets.loading.set(true);
      return markets;
    }

    function deliver(markets: FakeMarketScheduleFacade, schedules: MarketScheduleView[]) {
      markets.schedules.set(schedules);
      markets.loading.set(false);
    }

    it('asks for the schedules itself, now that no guard warms them', async () => {
      const markets = stillLoading();
      await AddSchedulePageObject.render({ markets, scheduleId: 'schedule-1' });

      expect(markets.loaded).toBe(true);
    });

    it('waits rather than offering an empty form', async () => {
      const page = await AddSchedulePageObject.render({ markets: stillLoading(), scheduleId: 'schedule-1' });

      expect(page.loadingStatus()).toBeInTheDocument();
      expect(page.queryNameField()).not.toBeInTheDocument();
      expect(page.querySaveButton()).not.toBeInTheDocument();
    });

    it('prefills once the market arrives, days and hours included', async () => {
      const markets = stillLoading();
      const page = await AddSchedulePageObject.render({ markets, scheduleId: 'schedule-1' });

      deliver(markets, [existing]);
      page.detectChanges();

      expect(page.nameField()).toHaveValue('Marché de Belleville');
      expect(page.dayButton('mardi')).toHaveAttribute('aria-pressed', 'true');
      expect(page.startTimeField('mardi')).toHaveValue('07:00');
    });

    it('amends the market that arrives rather than registering a second one', async () => {
      const markets = stillLoading();
      const page = await AddSchedulePageObject.render({ markets, scheduleId: 'schedule-1' });
      deliver(markets, [existing]);
      page.detectChanges();

      page.enterName('Marché Renommé').save();

      expect(markets.amended?.scheduleId).toBe('schedule-1');
      expect(markets.registered).toBeUndefined();
    });

    it('keeps what the vendor typed when the store updates underneath', async () => {
      const markets = stillLoading();
      const page = await AddSchedulePageObject.render({ markets, scheduleId: 'schedule-1' });
      deliver(markets, [existing]);
      page.detectChanges().enterName('Marché Renommé');

      markets.schedules.set([{ ...existing, startDate: '2026-08-01' }]);
      page.detectChanges();

      expect(page.nameField()).toHaveValue('Marché Renommé');
    });

    it('edits the schedule its link names', async () => {
      const other = { ...existing, scheduleId: 'schedule-2', marketId: 'market-2', market: { ...existing.market, name: 'Marché Saint-Antoine' } };
      const page = await AddSchedulePageObject.render({ markets: schedulesOf(other, existing), scheduleId: 'schedule-1' });

      expect(page.nameField()).toHaveValue('Marché de Belleville');
    });

    it('keeps a fortnightly market fortnightly', async () => {
      const markets = schedulesOf({ ...existing, frequency: { weeks: 2 } });
      const page = await AddSchedulePageObject.render({ markets, scheduleId: 'schedule-1' });

      page.enterName('Marché Renommé').save();

      expect(markets.amended?.schedule.frequency).toEqual({ weeks: 2 });
    });

    it('opens a stored day with no hours blank', async () => {
      const page = await AddSchedulePageObject.render({ markets: schedulesOf({ ...existing, days: [{ day: 'TUE' }] }), scheduleId: 'schedule-1' });

      expect(page.startTimeField('mardi')).toHaveValue('');
    });

    it('keeps the days the vendor picked when the store updates underneath', async () => {
      const markets = stillLoading();
      const page = await AddSchedulePageObject.render({ markets, scheduleId: 'schedule-1' });
      deliver(markets, [existing]);
      page.detectChanges().pickDay('jeudi');

      markets.schedules.set([{ ...existing, startDate: '2026-08-01' }]);
      page.detectChanges();

      expect(page.dayButton('jeudi')).toHaveAttribute('aria-pressed', 'true');
    });

    it('says so when the market is no longer in the calendar, offering no save', async () => {
      const markets = stillLoading();
      const page = await AddSchedulePageObject.render({ markets, scheduleId: 'schedule-1' });

      deliver(markets, []);
      page.detectChanges();

      expect(screen.getByText(/n'est plus dans votre calendrier/i)).toBeVisible();
      expect(page.marketsLink()).toHaveAttribute('href', '/dashboard/markets');
      expect(page.querySaveButton()).not.toBeInTheDocument();
    });

    it('amends via the facade with the schedule id and edited values', async () => {
      const markets = schedulesOf(existing);
      const page = await AddSchedulePageObject.render({ markets, scheduleId: 'schedule-1' });
      page.enterName('Marché Renommé');

      page.save();

      expect(markets.amended).toEqual({
        scheduleId: 'schedule-1',
        schedule: {
          market: { name: 'Marché Renommé', streetAddress: 'Bd de Belleville', codePostal: '75011', town: 'Paris', pitch: 'B12' },
          days: [{ day: 'TUE', startTime: '07:00', endTime: '14:30' }],
          frequency: { weeks: 1 },
        },
      });
    });
  });
});

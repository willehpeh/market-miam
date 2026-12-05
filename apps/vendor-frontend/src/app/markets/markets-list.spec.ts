import { TestBed } from '@angular/core/testing';
import { fireEvent, render, screen } from '@testing-library/angular';
import { provideRouter } from '@angular/router';
import { MarketsList } from './markets-list';
import { MarketScheduleFacade } from './market-schedule.facade';
import { FakeMarketScheduleFacade } from './fake.market-schedule.facade';
import { MarketScheduleView } from './market-schedules';

async function renderList() {
  const view = await render(MarketsList, {
    providers: [provideRouter([]), { provide: MarketScheduleFacade, useClass: FakeMarketScheduleFacade }],
  });
  const markets = TestBed.inject(MarketScheduleFacade) as FakeMarketScheduleFacade;
  return { view, markets };
}

const schedule = (overrides: Partial<MarketScheduleView> = {}): MarketScheduleView => ({
  scheduleId: 'schedule-1',
  marketId: 'market-1',
  market: { name: 'Marché de la Croix-Rousse', codePostal: '69004', town: 'Lyon' },
  startDate: '2026-07-15',
  days: [{ day: 'TUE', startTime: '08:00', endTime: '13:00' }],
  frequency: { weeks: 1 },
  ...overrides,
});

describe('MarketsList', () => {
  // Warm-only lives in the store facade now — the component asks unconditionally.
  it('loads the schedules on init', async () => {
    const { markets } = await renderList();
    expect(markets.loaded).toBe(true);
  });

  it('names each market', async () => {
    const { view, markets } = await renderList();
    markets.schedules.set([
      schedule(),
      schedule({ scheduleId: 'schedule-2', marketId: 'm2', market: { name: 'Marché Saint-Antoine', codePostal: '69002', town: 'Lyon' } }),
    ]);
    view.detectChanges();

    expect(screen.getByText('Marché de la Croix-Rousse')).toBeInTheDocument();
    expect(screen.getByText('Marché Saint-Antoine')).toBeInTheDocument();
  });

  it('shows the most recently added schedule first', async () => {
    const { view, markets } = await renderList();
    markets.schedules.set([schedule({ scheduleId: 'schedule-1' }), schedule({ scheduleId: 'schedule-2' })]);
    view.detectChanges();

    const editHrefs = screen
      .getAllByRole('link')
      .map((link) => link.getAttribute('href'))
      .filter((href) => href?.endsWith('/edit'));
    expect(editHrefs).toEqual(['/dashboard/markets/schedule-2/edit', '/dashboard/markets/schedule-1/edit']);
  });

  it('lists each day in French, ordered Monday first, with its time range', async () => {
    const { view, markets } = await renderList();
    markets.schedules.set([
      schedule({
        days: [
          { day: 'SUN', startTime: '08:00', endTime: '13:30' },
          { day: 'TUE', startTime: '08:00', endTime: '13:00' },
        ],
      }),
    ]);
    view.detectChanges();

    const days = screen.getAllByRole('term').map((el) => el.textContent);
    expect(days).toEqual(['Mardi', 'Dimanche']);
    expect(screen.getByText('8h – 13h')).toBeInTheDocument();
    expect(screen.getByText('8h – 13h30')).toBeInTheDocument();
  });

  it('labels a weekly cadence', async () => {
    const { view, markets } = await renderList();
    markets.schedules.set([schedule({ frequency: { weeks: 1 } })]);
    view.detectChanges();

    expect(screen.getByText('chaque semaine')).toBeInTheDocument();
  });

  it('labels a multi-week cadence', async () => {
    const { view, markets } = await renderList();
    markets.schedules.set([schedule({ frequency: { weeks: 2 } })]);
    view.detectChanges();

    expect(screen.getByText('toutes les 2 semaines')).toBeInTheDocument();
  });

  it('links each schedule card to its edit route', async () => {
    const { view, markets } = await renderList();
    markets.schedules.set([schedule()]);
    view.detectChanges();

    expect(screen.getByRole('link', { name: /marché de la croix-rousse/i })).toHaveAttribute(
      'href',
      '/dashboard/markets/schedule-1/edit',
    );
  });

  it('links each card to the prices for its market', async () => {
    const { view, markets } = await renderList();
    markets.schedules.set([schedule()]);
    view.detectChanges();

    expect(screen.getByRole('link', { name: /tarifs/i })).toHaveAttribute(
      'href',
      '/dashboard/market-prices/market-1',
    );
  });

  it('links the add button to the new-market route', async () => {
    await renderList();
    expect(screen.getByRole('link', { name: /ajouter/i })).toHaveAttribute('href', '/dashboard/markets/new');
  });

  it('returns to the dashboard', async () => {
    await renderList();
    expect(screen.getByRole('link', { name: /retour/i })).toHaveAttribute('href', '/dashboard');
  });

  it('says the markets could not be loaded when they failed to arrive', async () => {
    const { view, markets } = await renderList();
    markets.failed.set(true);
    view.detectChanges();

    expect(screen.getByText("Vos marchés n'ont pas pu être chargés.")).toBeInTheDocument();
    expect(screen.queryByText(/calendrier est vide/i)).toBeNull();
    expect(screen.queryByRole('link', { name: /ajouter/i })).toBeNull();
  });

  it('waits while the markets are still arriving, rather than call the calendar empty', async () => {
    const { view, markets } = await renderList();
    markets.loading.set(true);
    view.detectChanges();

    expect(screen.getByRole('status', { name: /chargement/i })).toBeInTheDocument();
    expect(screen.queryByText(/calendrier est vide/i)).toBeNull();
  });

  it('asks for the markets again when the vendor retries', async () => {
    const { view, markets } = await renderList();
    markets.failed.set(true);
    view.detectChanges();
    markets.loaded = false;

    fireEvent.click(screen.getByRole('button', { name: /réessayer/i }));

    expect(markets.loaded).toBe(true);
  });

  it('says the calendar is empty when there are no schedules', async () => {
    await renderList();
    expect(screen.getByText(/calendrier est vide/i)).toBeInTheDocument();
  });

  it('drops the empty line once a market is scheduled', async () => {
    const { view, markets } = await renderList();
    markets.schedules.set([schedule()]);
    view.detectChanges();

    expect(screen.queryByText(/calendrier est vide/i)).toBeNull();
  });
});

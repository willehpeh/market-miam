import { fireEvent, render, screen } from '@testing-library/angular';
import { ReadMore } from './read-more';

const SHORT = 'Mijoté au vin rouge pendant six heures.';
const LONG = 'Pliés à la main chaque matin, farce de bœuf aux épices douces, coriandre fraîche et oignons nouveaux. Servis tièdes avec notre sauce pimentée maison.';

function readMoreButton(): HTMLElement | null {
  return screen.queryByRole('button');
}

describe('ReadMore', () => {
  it('shows a text of 140 characters or fewer whole, with nothing to press', async () => {
    await render(ReadMore, { inputs: { text: SHORT } });

    expect(screen.getByText(SHORT)).toBeInTheDocument();
    expect(readMoreButton()).toBeNull();
  });

  it('offers to read more of a longer text', async () => {
    await render(ReadMore, { inputs: { text: LONG } });

    expect(readMoreButton()).toHaveAttribute('aria-expanded', 'false');
  });

  it('shows the whole text once asked, with nothing left to press', async () => {
    await render(ReadMore, { inputs: { text: LONG } });

    fireEvent.click(screen.getByRole('button'));

    expect(readMoreButton()).toBeNull();
  });

  it('folds a new text again', async () => {
    const view = await render(ReadMore, { inputs: { text: LONG } });
    fireEvent.click(screen.getByRole('button'));

    await view.rerender({ inputs: { text: `${LONG} Et un mot de plus.` } });

    expect(readMoreButton()).toBeInTheDocument();
  });
});

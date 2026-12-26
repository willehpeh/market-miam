import { ItemOutcome } from '../market-days/market-days';
import { Bilan } from './selling-record';

// Named in the bilan form's own words, so the vendor recognises their answers, and each
// clear on its own beside a tick box: about past mornings, at this market
// (BILAN-RETROSPECTIVE-PLAN.md decision 8).
// A closed set, so a surface that wants to treat the piles differently — the editor tints
// the three that are claims and leaves the two that are not — gets that checked rather than
// matching on loose strings.
export type PileName =
  | 'Souvent épuisé ici'
  | 'Se vend bien ici'
  | 'Se vend moins bien ici'
  | 'Ventes variables ici'
  | 'Pas encore assez de bilans';

const NAMES: Record<ItemOutcome, PileName> = {
  sold_out: 'Souvent épuisé ici',
  did_well: 'Se vend bien ici',
  did_not_do_well: 'Se vend moins bien ici',
};

const ENOUGH_TO_CLAIM = 3;

// The whole rule, in one place, because it is a UX threshold the pilot is expected to move
// (decision 4). Undefined for a dish never brought to the market asked about: the absence
// has no single name — the menu editor stays silent, the record page calls it Jamais
// apporté ici — so each surface names it rather than this.
export function pile(bilans: Bilan[]): PileName | undefined {
  if (bilans.length === 0) {
    return undefined;
  }
  if (bilans.length < ENOUGH_TO_CLAIM) {
    return 'Pas encore assez de bilans';
  }
  // Candidates in most-recent-first order, which is what breaks a tie: two outcomes can
  // both reach half, and the recent morning describes the clientele being packed for.
  const recentFirst = [...bilans].reverse().map((bilan) => bilan.outcome);
  const dominant = recentFirst.find((outcome) => count(bilans, outcome) * 2 >= bilans.length);
  return dominant ? NAMES[dominant] : 'Ventes variables ici';
}

function count(bilans: Bilan[], outcome: ItemOutcome): number {
  return bilans.filter((bilan) => bilan.outcome === outcome).length;
}

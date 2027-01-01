import { isSiret } from './siret';

const FRENCH_VAT_NUMBER = /^FR[0-9A-Z]{2}\d{9}$/;

function sirenOf(siret: string): string {
  return siret.replace(/\s/g, '').slice(0, 9);
}

function unspaced(input: string): string {
  return input.replace(/\s/g, '').toUpperCase();
}

export function vatNumberOf(siret: string): string {
  if (!isSiret(siret)) {
    return '';
  }
  const siren = sirenOf(siret);
  const key = (12 + 3 * (Number(siren) % 97)) % 97;
  return `FR${String(key).padStart(2, '0')}${siren}`;
}

export function isVatNumberOf(siret: string, input: string): boolean {
  const number = unspaced(input);
  return FRENCH_VAT_NUMBER.test(number) && number.endsWith(sirenOf(siret));
}

export function groupedVatNumber(input: string): string {
  const number = unspaced(input).slice(0, 13);
  return [number.slice(0, 2), number.slice(2, 4), number.slice(4)].filter((group) => group !== '').join(' ');
}

export function recordedVatNumber(input: string): string {
  return unspaced(input);
}

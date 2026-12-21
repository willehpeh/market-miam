// The form's copy of the Siret value object's rule, so a typo is caught before the registry
// lookup and before the save. The API stays the authority (ADR 0046).
export function isSiret(input: string): boolean {
  const digits = input.replace(/\s/g, '');
  if (!/^\d{14}$/.test(digits)) {
    return false;
  }
  const sum = [...digits].reverse().reduce((total, char, index) => {
    const doubled = index % 2 === 1 ? Number(char) * 2 : Number(char);
    return total + (doubled > 9 ? doubled - 9 : doubled);
  }, 0);
  return sum % 10 === 0;
}

export function groupedSiret(input: string): string {
  const digits = input.replace(/\D/g, '').slice(0, 14);
  return [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6, 9), digits.slice(9)].filter((group) => group !== '').join(' ');
}

export class StripeForm {
  constructor(private readonly fields: [string, string][] = []) {}

  static listing(forms: StripeForm[]): StripeForm {
    return forms.reduce((list, form, index) => list.within(String(index), form), new StripeForm());
  }

  with(values: Record<string, string | undefined>): StripeForm {
    const given = Object.entries(values).flatMap(([name, value]): [string, string][] => (value === undefined ? [] : [[name, value]]));
    return new StripeForm([...this.fields, ...given]);
  }

  within(key: string, form: StripeForm): StripeForm {
    return new StripeForm([...this.fields, ...form.fields.map(([name, value]): [string, string] => [form.nestedName(key, name), value])]);
  }

  encoded(): URLSearchParams {
    return new URLSearchParams(this.fields);
  }

  private nestedName(key: string, name: string): string {
    const bracket = name.indexOf('[');
    return bracket === -1 ? `${key}[${name}]` : `${key}[${name.slice(0, bracket)}]${name.slice(bracket)}`;
  }
}

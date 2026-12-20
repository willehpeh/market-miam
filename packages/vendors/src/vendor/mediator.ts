import { DomainError, Url } from '@market-miam/common';

export class IncompleteMediatorError extends DomainError {
  override readonly name = 'IncompleteMediatorError';

  constructor() {
    super('A médiateur is named together with its site');
  }
}

export class MissingMediatorError extends DomainError {
  override readonly name = 'MissingMediatorError';

  constructor() {
    super('A vendor names the médiateur de la consommation they subscribe to');
  }
}

// Required (ADR 0054, amended 2026-12-04): L612-1 binds every sale to a consumer.
export class Mediator {

  private readonly _name: string;
  private readonly _url: Url;

  constructor(name: string | null, url: string | null) {
    const trimmedName = name?.trim() || null;
    const trimmedUrl = url?.trim() || null;
    if (trimmedName === null && trimmedUrl === null) {
      throw new MissingMediatorError();
    }
    if (trimmedName === null || trimmedUrl === null) {
      throw new IncompleteMediatorError();
    }
    this._name = trimmedName;
    this._url = new Url(trimmedUrl);
  }

  recorded(): { mediatorName: string; mediatorUrl: string } {
    return { mediatorName: this._name, mediatorUrl: this._url.value() };
  }
}

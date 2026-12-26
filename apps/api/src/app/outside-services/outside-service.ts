import { Url } from '@market-miam/common';

export class OutsideService {
  constructor(
    private readonly baseUrl: Url,
    private readonly unreachable: () => Error,
    private readonly timeoutMs: number,
  ) {}

  async call(path: string, request: RequestInit): Promise<Response> {
    const response = await fetch(new URL(path, this.baseUrl.value()), {
      ...request,
      signal: AbortSignal.timeout(this.timeoutMs),
    }).catch(() => {
      throw this.unreachable();
    });
    if (response.status === 429 || response.status >= 500) {
      throw this.unreachable();
    }
    return response;
  }
}

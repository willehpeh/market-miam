const RENEWED_BEFORE_EXPIRY_MS = 60_000;

export class ManagementToken {
  private constructor(
    private readonly token: string,
    private readonly expiresAt: number,
  ) {}

  static async readFrom(response: Response, requestedAt: number): Promise<ManagementToken> {
    const { access_token, expires_in } = (await response.json()) as { access_token: string; expires_in: number };
    return new ManagementToken(access_token, requestedAt + expires_in * 1000);
  }

  authorization(): string {
    return `Bearer ${this.token}`;
  }

  isDueForRenewalAt(now: number): boolean {
    return now >= this.expiresAt - RENEWED_BEFORE_EXPIRY_MS;
  }
}

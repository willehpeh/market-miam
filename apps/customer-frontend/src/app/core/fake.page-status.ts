import { PageStatus } from './page-status';

export class FakePageStatus implements PageStatus {
  private missing = false;

  notFound(): void {
    this.missing = true;
  }

  saidNotFound(): boolean {
    return this.missing;
  }
}

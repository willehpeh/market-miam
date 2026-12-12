import { ExternalNavigation } from './external-navigation';

export class FakeExternalNavigation implements ExternalNavigation {
  visited: string | null = null;

  goTo(url: string): void {
    this.visited = url;
  }
}

import { computed, Signal } from '@angular/core';

export interface Feed {
  readonly loading: Signal<boolean>;
  readonly failed: Signal<boolean>;

  load(): void;
}

export class Feeds {
  readonly loading = computed(() => this.feeds.some((feed) => feed.loading()));
  readonly failed = computed(() => this.feeds.some((feed) => feed.failed()));

  private constructor(private readonly feeds: Feed[]) {}

  static of(...feeds: Feed[]): Feeds {
    return new Feeds(feeds);
  }

  load(): void {
    this.feeds.forEach((feed) => feed.load());
  }
}

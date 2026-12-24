import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';

@Component({
  selector: 'app-storefront-hero',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgOptimizedImage],
  host: { class: 'contents' },
  styles: `
    @supports (animation-timeline: scroll()) {
      @media (prefers-reduced-motion: no-preference) {
        .cover-photo {
          animation: cover-drift linear both;
          animation-timeline: scroll(root);
          animation-range: 0 60vh;
        }
        @keyframes cover-drift {
          from {
            transform: scale(1.2) translateY(-6%);
          }
          to {
            transform: scale(1.2) translateY(8%);
          }
        }
      }
    }
  `,
  template: `
    <div class="relative lg:contents">
      <div class="lg:relative lg:col-span-2 lg:-mx-8">
        @if (coverReference(); as cover) {
          <!-- The cover is the LCP element on every storefront: priority emits the preload
               link and the high fetch priority during the server render. fill, because the
               box changes shape at lg and the crop is the box's business, not the image's. -->
          <span class="absolute inset-0 block overflow-hidden">
            <img
              [ngSrc]="cover"
              fill
              priority
              [loaderParams]="{ transform: 'c_fill,ar_16:10' }"
              sizes="100vw"
              alt=""
              class="cover-photo object-cover"
            />
          </span>
        } @else {
          <div class="hatch absolute inset-0"></div>
        }
        <ng-content select="[heroBar]" />
        <section class="relative h-36 lg:h-56">
          @if (!coverReference()) {
            <span class="kicker absolute left-5 top-5 rounded-pill bg-surface/85 px-3 py-1 lg:left-8">photo du stand</span>
          }
          <div class="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/65 via-black/25 to-transparent px-5 pb-4 pt-12 lg:px-8 lg:pb-7">
            <h1 class="text-3xl font-bold tracking-tight text-white lg:text-5xl">{{ name() }}</h1>
          </div>
        </section>
      </div>
      <ng-content />
    </div>
  `,
})
export class StorefrontHero {
  readonly coverReference = input<string | null>(null);
  readonly name = input.required<string>();
}

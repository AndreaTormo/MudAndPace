import { NgClass } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, input, signal } from '@angular/core';
import { Params, RouterLink } from '@angular/router';
import { ShopEvent } from '../../../../core/models/shop.model';
import { ElevationProfile } from '../../../../shared/components/elevation-profile/elevation-profile';
import { MountainSilhouette } from '../../../../shared/components/mountain-silhouette/mountain-silhouette';
import { StarRating } from '../../../../shared/components/star-rating/star-rating';
import { resolveAssetUrl } from '../../../../shared/utils/asset.util';
import {
  formatDate,
  formatDistance,
  formatElevation,
  formatPrice
} from '../../../../shared/utils/format.util';
import { hashSeed } from '../../../../shared/utils/seeded-random.util';

@Component({
  selector: 'app-event-shop-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgClass, RouterLink, StarRating, MountainSilhouette, ElevationProfile],
  template: `
    <a
      [routerLink]="['/shop/experiences', event().slug]"
      [queryParams]="queryParams()"
      [attr.aria-label]="event().name"
      class="shop-event-card group flex h-full w-full flex-col overflow-hidden rounded-2xl border bg-surface text-left transition-transform duration-200 ease-out will-change-transform hover:-translate-y-[3px] focus-visible:outline-none active:scale-[0.99]"
    >
      <div
        class="shop-card-cover relative shrink-0 overflow-hidden"
        [ngClass]="featured() ? 'h-56 sm:h-64' : 'h-44'"
      >
        @if (showImage(); as url) {
          <img
            [src]="url"
            alt=""
            loading="lazy"
            (error)="imageFailed.set(true)"
            class="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
          />
        } @else {
          <app-mountain-silhouette
            class="absolute inset-0"
            [seed]="seed()"
            [elevationGain]="event().elevationGain"
          />
        }

        @if (event().category; as category) {
          <span class="shop-card-chip absolute left-3 top-3 rounded-full border px-2 py-0.5 text-xs font-medium">
            {{ category.name }}
          </span>
        }

        @if (hasRating()) {
          <span class="shop-card-rating absolute right-3 top-3 rounded-full border px-2 py-1">
            <app-star-rating
              [value]="event().rating!.average"
              [readOnly]="true"
              [showValue]="true"
              [label]="'Valoración de ' + event().name"
            />
          </span>
        }
      </div>

      <div class="flex flex-1 flex-col" [ngClass]="featured() ? 'p-5 sm:p-6' : 'p-4'">
        <h3
          class="line-clamp-2 font-display font-semibold leading-snug text-gray-900 transition-colors group-hover:text-brand"
          [ngClass]="featured() ? 'text-xl sm:text-2xl' : 'text-base'"
        >
          {{ event().name }}
        </h3>

        @if (featured() && event().description) {
          <p class="mt-2 line-clamp-3 text-sm text-gray-600">{{ event().description }}</p>
        }

        <div class="shop-card-meta mt-3 space-y-1.5 text-xs text-gray-500">
          <span class="flex items-center gap-1.5">
            <svg class="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <rect x="3" y="4" width="18" height="17" rx="2" />
              <path stroke-linecap="round" d="M8 2v4M16 2v4M3 10h18" />
            </svg>
            {{ dateText() }}
          </span>

          <span class="flex items-center gap-1.5">
            <svg class="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
            </svg>
            <span class="truncate">{{ locationText() }}</span>
          </span>

          @if (event().host; as host) {
            <span class="flex items-center gap-1.5">
              <svg class="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              <span class="truncate">{{ host.name }}</span>
            </span>
          }
        </div>

        <app-elevation-profile
          class="shop-card-profile mt-4 block h-8 w-full"
          [seed]="seed()"
        />

        @if (visibleVariants().length > 0) {
          <div class="shop-card-variants mt-3 flex flex-wrap gap-1.5">
            @for (variant of visibleVariants(); track $index) {
              <span class="rounded-full border px-2.5 py-1 text-xs font-medium">
                {{ variant.name }} · {{ formatDistance(variant.distanceKm) }}
              </span>
            }
            @if (remainingVariants() > 0) {
              <span class="rounded-full border px-2.5 py-1 text-xs font-medium">
                +{{ remainingVariants() }}
              </span>
            }
          </div>
        }

        <div class="shop-card-footer mt-auto flex items-end justify-between gap-3 pt-4">
          <div class="min-w-0">
            <span class="shop-card-specs block">
              {{ distanceText() }} · {{ elevationText() }}
            </span>
            <span class="shop-card-detail mt-1 block text-xs font-semibold text-brand">
              Ver detalles →
            </span>
          </div>
          <span class="shop-card-price shrink-0 text-lg font-bold">{{ priceText() }}</span>
        </div>
      </div>
    </a>
  `
})
export class EventShopCard {
  readonly event = input.required<ShopEvent>();
  readonly featured = input(false);
  readonly queryParams = input<Params | null>(null);

  protected readonly variants = computed(() => this.event().variants ?? []);
  protected readonly visibleVariants = computed(() => this.variants().slice(0, 3));
  protected readonly remainingVariants = computed(() =>
    Math.max(0, this.variants().length - this.visibleVariants().length)
  );
  protected readonly hasRating = computed(() => (this.event().rating?.total ?? 0) > 0);
  protected readonly formatDistance = formatDistance;
  protected readonly seed = computed(() =>
    hashSeed(this.event().slug || this.event()._id || this.event().name)
  );

  protected readonly imageFailed = signal(false);
  protected readonly imageUrl = computed(() => {
    const images = this.event().images ?? [];
    if (!Array.isArray(images) || images.length === 0) {
      return null;
    }
    const cover = images.find((image) => image?.isCover) ?? images[0];
    const rawUrl = cover?.url;
    if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
      return null;
    }
    return resolveAssetUrl(rawUrl);
  });
  protected readonly showImage = computed(() => (this.imageFailed() ? null : this.imageUrl()));

  private readonly syncImageState = effect(() => {
    this.event();
    this.imageFailed.set(false);
  }, { allowSignalWrites: true });

  protected readonly dateText = computed(() => formatDate(this.event().startDate));

  protected readonly locationText = computed(() => {
    const location = this.event().location;
    if (!location) {
      return 'Ubicación por confirmar';
    }
    return location.city ? `${location.city} · ${location.name}` : location.name;
  });

  protected readonly distanceText = computed(() => formatDistance(this.event().distanceKm));
  protected readonly elevationText = computed(() => formatElevation(this.event().elevationGain));
  protected readonly priceText = computed(() => formatPrice(this.event().price));
}

import { ChangeDetectionStrategy, Component, computed, effect, input, signal } from '@angular/core';
import { Params, RouterLink } from '@angular/router';
import { ShopEvent } from '../../../../core/models/shop.model';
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
  selector: 'app-race-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MountainSilhouette, StarRating],
  template: `
    <a
      [routerLink]="['/shop/experiences', event().slug]"
      [queryParams]="queryParams()"
      [attr.aria-label]="'Ver detalles de ' + event().name"
      class="shop-race-card group"
    >
      <div class="shop-race-cover">
        @if (showImage(); as url) {
          <img
            [src]="url"
            [alt]="'Imagen de ' + event().name"
            loading="lazy"
            decoding="async"
            (error)="imageFailed.set(true)"
            class="shop-race-cover-img"
          />
        } @else {
          <app-mountain-silhouette
            class="absolute inset-0"
            [seed]="seed()"
            [elevationGain]="event().elevationGain"
          />
        }

        <span class="shop-race-cover-shade" aria-hidden="true"></span>

        @if (event().category; as category) {
          <span class="shop-race-chip">{{ category.name }}</span>
        }

        @if (hasRating()) {
          <span class="shop-race-rating">
            <app-star-rating
              [value]="event().rating!.average"
              [readOnly]="true"
              [showValue]="true"
              [label]="'Valoración de ' + event().name"
            />
          </span>
        }
      </div>

      <div class="shop-race-body">
        <h3 class="shop-race-title">{{ event().name }}</h3>

        <dl class="shop-race-meta">
          <div>
            <dt class="sr-only">Fecha</dt>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <rect x="3" y="4" width="18" height="17" rx="2" />
              <path stroke-linecap="round" d="M8 2v4M16 2v4M3 10h18" />
            </svg>
            <dd>{{ dateText() }}</dd>
          </div>
          <div>
            <dt class="sr-only">Ubicación</dt>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M17.657 16.657 13.414 20.9a1.998 1.998 0 0 1-2.827 0l-4.244-4.243a8 8 0 1 1 11.314 0z" />
              <circle cx="12" cy="11" r="3" />
            </svg>
            <dd>{{ locationText() }}</dd>
          </div>
        </dl>

        <div class="shop-race-specs">
          <span>
            <small>Distancia</small>
            <strong>{{ distanceText() }}</strong>
          </span>
          <span>
            <small>Desnivel +</small>
            <strong>{{ elevationText() }}</strong>
          </span>
        </div>

        <div class="shop-race-footer">
          <div class="shop-race-price">
            <span>Desde</span>
            <strong>{{ priceText() }}</strong>
          </div>
          <span class="shop-race-cta">
            Ver detalles
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
            </svg>
          </span>
        </div>
      </div>
    </a>
  `
})
export class RaceCard {
  readonly event = input.required<ShopEvent>();
  readonly queryParams = input<Params | null>(null);

  protected readonly seed = computed(() =>
    hashSeed(this.event().slug || this.event()._id || this.event().name)
  );
  protected readonly hasRating = computed(() => (this.event().rating?.total ?? 0) > 0);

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

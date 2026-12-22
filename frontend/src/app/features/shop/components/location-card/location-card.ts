import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { EventLocation } from '../../../../core/models/event.model';
import { resolveAssetUrl } from '../../../../shared/utils/asset.util';

@Component({
  selector: 'app-location-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      (click)="selected.emit(location())"
      [attr.aria-label]="'Explorar carreras en ' + location().name"
      class="shop-destination-card group"
    >
      @if (showImage(); as url) {
        <img
          [src]="url"
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          (error)="imageFailed.set(true)"
          class="shop-photo-card-img"
        />
      } @else {
        <span class="shop-photo-card-fallback" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <path stroke-linecap="round" stroke-linejoin="round" d="M17.657 16.657 13.414 20.9a1.998 1.998 0 0 1-2.827 0l-4.244-4.243a8 8 0 1 1 11.314 0z" />
            <circle cx="12" cy="11" r="3" />
          </svg>
        </span>
      }

      <span class="shop-photo-shade shop-photo-shade--strong" aria-hidden="true"></span>

      <span class="shop-photo-content">
        <span class="shop-photo-eyebrow">Destino</span>
        <span class="shop-photo-title shop-photo-title--large">{{ location().name }}</span>
        <span class="shop-destination-meta">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M17.657 16.657 13.414 20.9a1.998 1.998 0 0 1-2.827 0l-4.244-4.243a8 8 0 1 1 11.314 0z" />
            <circle cx="12" cy="11" r="3" />
          </svg>
          <span>{{ metaText() }}</span>
        </span>
        <span class="shop-photo-link">
          Ver carreras
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
          </svg>
        </span>
      </span>
    </button>
  `
})
export class LocationCard {
  readonly location = input.required<EventLocation>();
  readonly selected = output<EventLocation>();

  protected readonly imageFailed = signal(false);
  protected readonly imageUrl = computed(() => {
    const url = this.location().imageUrl?.trim();
    return url ? resolveAssetUrl(url) : null;
  });
  protected readonly showImage = computed(() => (this.imageFailed() ? null : this.imageUrl()));
  protected readonly metaText = computed(() => {
    const location = this.location();
    const city = location.city?.trim();
    const country = location.country?.trim();
    const name = location.name?.trim();
    const normalize = (value: string) =>
      value
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();

    if (city && country) {
      return name && normalize(city) === normalize(name) ? country : `${city} · ${country}`;
    }
    return city || country || 'Carreras de montaña';
  });

  constructor() {
    effect(() => {
      this.location().imageUrl;
      this.imageFailed.set(false);
    }, { allowSignalWrites: true });
  }
}

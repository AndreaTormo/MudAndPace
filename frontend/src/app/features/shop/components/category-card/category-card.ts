import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { EventCategory } from '../../../../core/models/event.model';
import { resolveAssetUrl } from '../../../../shared/utils/asset.util';

@Component({
  selector: 'app-category-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      (click)="selected.emit(category())"
      [attr.aria-label]="'Explorar carreras de ' + category().name"
      class="shop-category-card group"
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
            <path stroke-linecap="round" stroke-linejoin="round" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 0 1 0 2.828l-7 7a2 2 0 0 1-2.828 0l-7-7A1.994 1.994 0 0 1 3 12V7a4 4 0 0 1 4-4z" />
          </svg>
        </span>
      }

      <span class="shop-photo-shade" aria-hidden="true"></span>

      <span class="shop-photo-content">
        <span class="shop-photo-eyebrow">Categoría</span>
        <span class="shop-photo-title">{{ category().name }}</span>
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
export class CategoryCard {
  readonly category = input.required<EventCategory>();
  readonly selected = output<EventCategory>();

  protected readonly imageFailed = signal(false);
  protected readonly imageUrl = computed(() => {
    const url = this.category().imageUrl?.trim();
    return url ? resolveAssetUrl(url) : null;
  });
  protected readonly showImage = computed(() => (this.imageFailed() ? null : this.imageUrl()));

  constructor() {
    effect(() => {
      this.category().imageUrl;
      this.imageFailed.set(false);
    }, { allowSignalWrites: true });
  }
}

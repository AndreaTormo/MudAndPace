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
      class="shop-tile-card group flex h-full w-full flex-col overflow-hidden rounded-2xl border text-left transition-transform duration-200 ease-out will-change-transform hover:-translate-y-[3px] active:scale-[0.99] motion-reduce:transition-none"
    >
      <div class="shop-tile-cover h-36 w-full shrink-0">
        @if (showImage(); as url) {
          <img
            [src]="url"
            [alt]="category().name"
            loading="lazy"
            (error)="imageFailed.set(true)"
            class="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03] motion-reduce:transition-none"
          />
          <div
            class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent"
            aria-hidden="true"
          ></div>
        } @else {
          <div class="shop-tile-fallback flex h-full w-full items-center justify-center">
            <svg class="h-10 w-10 opacity-85" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
            </svg>
          </div>
        }

        <span class="shop-tile-chip absolute left-3 top-3 rounded-full border px-2.5 py-0.5 text-[0.68rem] font-semibold uppercase tracking-wider">
          Categoría
        </span>
      </div>

      <div class="flex flex-1 flex-col p-4">
        <h3 class="line-clamp-1 font-display text-base font-semibold leading-snug text-gray-900 transition-colors group-hover:text-brand">
          {{ category().name }}
        </h3>
        <p class="shop-tile-meta mt-1 line-clamp-2 text-xs leading-relaxed">
          Explora las carreras de esta modalidad.
        </p>

        <div class="shop-tile-footer mt-auto flex items-center justify-between pt-3">
          <span class="shop-tile-arrow text-xs font-semibold">Ver carreras →</span>
        </div>
      </div>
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

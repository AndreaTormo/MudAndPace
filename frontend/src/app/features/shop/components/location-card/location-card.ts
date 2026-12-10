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
      class="shop-tile-card group flex h-full w-full flex-col overflow-hidden rounded-2xl border text-left transition-transform duration-200 ease-out will-change-transform hover:-translate-y-[3px] active:scale-[0.99] motion-reduce:transition-none"
    >
      <div class="shop-tile-cover h-36 w-full shrink-0">
        @if (showImage(); as url) {
          <img
            [src]="url"
            [alt]="location().name"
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
              <path stroke-linecap="round" stroke-linejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path stroke-linecap="round" stroke-linejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </div>
        }

        <span class="shop-tile-chip absolute left-3 top-3 rounded-full border px-2.5 py-0.5 text-[0.68rem] font-semibold uppercase tracking-wider">
          Destino
        </span>
      </div>

      <div class="flex flex-1 flex-col p-4">
        <h3 class="line-clamp-1 font-display text-base font-semibold leading-snug text-gray-900 transition-colors group-hover:text-brand">
          {{ location().name }}
        </h3>
        <p class="shop-tile-meta mt-1 line-clamp-1 flex items-center gap-1.5 text-xs">
          <svg class="h-3.5 w-3.5 shrink-0 opacity-75" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
          </svg>
          <span class="truncate">{{ metaText() }}</span>
        </p>

        <div class="shop-tile-footer mt-auto flex items-center justify-between pt-3">
          <span class="shop-tile-arrow text-xs font-semibold">Ver carreras →</span>
        </div>
      </div>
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
    return this.location().city || 'Destino de montaña';
  });

  constructor() {
    effect(() => {
      this.location().imageUrl;
      this.imageFailed.set(false);
    }, { allowSignalWrites: true });
  }
}

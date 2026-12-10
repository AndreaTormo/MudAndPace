import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { EventHost } from '../../../../core/models/event.model';
import { resolveAssetUrl } from '../../../../shared/utils/asset.util';

@Component({
  selector: 'app-host-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      (click)="selected.emit(host())"
      class="shop-tile-card group flex h-full w-full flex-col overflow-hidden rounded-2xl border text-left transition-transform duration-200 ease-out will-change-transform hover:-translate-y-[3px] active:scale-[0.99] motion-reduce:transition-none"
    >
      <div class="shop-tile-cover shop-tile-cover--logo flex h-36 w-full shrink-0 items-center justify-center p-5">
        @if (showImage(); as url) {
          <img
            [src]="url"
            [alt]="host().name"
            loading="lazy"
            (error)="imageFailed.set(true)"
            class="h-full w-full object-contain transition-transform duration-300 ease-out group-hover:scale-[1.03] motion-reduce:transition-none"
          />
        } @else {
          <div class="shop-tile-fallback flex h-full w-full items-center justify-center rounded-xl">
            <span class="font-display text-3xl font-bold uppercase tracking-tight">
              {{ host().name.charAt(0) }}
            </span>
          </div>
        }

        <span class="shop-tile-chip absolute left-3 top-3 rounded-full border px-2.5 py-0.5 text-[0.68rem] font-semibold uppercase tracking-wider">
          Organizador
        </span>
      </div>

      <div class="flex flex-1 flex-col p-4">
        <h3 class="line-clamp-1 font-display text-base font-semibold leading-snug text-gray-900 transition-colors group-hover:text-brand">
          {{ host().name }}
        </h3>
        <p class="shop-tile-meta mt-1 line-clamp-2 text-xs leading-relaxed">
          Circuito y eventos oficiales de montaña.
        </p>

        <div class="shop-tile-footer mt-auto flex items-center justify-between pt-3">
          <span class="shop-tile-arrow text-xs font-semibold">Ver carreras →</span>
        </div>
      </div>
    </button>
  `
})
export class HostCard {
  readonly host = input.required<EventHost>();
  readonly selected = output<EventHost>();

  protected readonly imageFailed = signal(false);
  protected readonly imageUrl = computed(() => {
    const url = this.host().imageUrl?.trim();
    return url ? resolveAssetUrl(url) : null;
  });
  protected readonly showImage = computed(() => (this.imageFailed() ? null : this.imageUrl()));

  constructor() {
    effect(() => {
      this.host().imageUrl;
      this.imageFailed.set(false);
    }, { allowSignalWrites: true });
  }
}

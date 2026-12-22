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
      [attr.aria-label]="'Ver carreras de ' + host().name"
      class="shop-host-card group"
    >
      <span class="shop-host-logo">
        @if (showImage(); as url) {
          <img
            [src]="url"
            [alt]="'Logo de ' + host().name"
            loading="lazy"
            decoding="async"
            (error)="imageFailed.set(true)"
            class="shop-host-logo-img"
          />
        } @else {
          <span class="shop-host-logo-fallback" aria-hidden="true">
            {{ host().name.charAt(0) }}
          </span>
        }
      </span>

      <span class="shop-host-body">
        <span class="shop-host-eyebrow">Organizador</span>
        <span class="shop-host-name">{{ host().name }}</span>
        <span class="shop-host-link">
          Ver sus carreras
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
          </svg>
        </span>
      </span>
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

import { ChangeDetectionStrategy, Component, HostListener, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CartStore } from '../../../core/stores/cart.store';
import { formatDate, formatPrice, formatTime } from '../../../shared/utils/format.util';

@Component({
  selector: 'app-cart-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    @if (cart.isOpen()) {
      <div class="cart-backdrop" (click)="cart.close()" aria-hidden="true"></div>
      <aside class="cart-panel" aria-label="Carrito de compras">
        <header class="cart-panel-header">
          <div>
            <p class="cart-panel-title">Tu carrito</p>
            <p class="cart-panel-subtitle">
              {{ cart.count() }} {{ cart.count() === 1 ? 'plaza' : 'plazas' }}
            </p>
          </div>
          <button
            type="button"
            class="cart-icon-button"
            (click)="cart.close()"
            aria-label="Cerrar carrito"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
            </svg>
          </button>
        </header>

        <div class="cart-panel-body">
          @if (cart.loading()) {
            <div class="space-y-3">
              @for (item of [1, 2, 3]; track item) {
                <div class="h-20 animate-pulse rounded-xl bg-gray-100"></div>
              }
            </div>
          } @else if (cart.isEmpty()) {
            <div class="cart-empty">
              <span class="cart-empty-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="cart-glyph">
                  <path d="M2.4 3.3h2.6l1.5 3.3" />
                  <path class="cart-basket" d="M6.5 6.6H20.6L18.9 14.2a1.4 1.4 0 0 1-1.4 1.1H9.1a1.4 1.4 0 0 1-1.4-1.1L6.5 6.6Z" />
                  <path class="cart-slat" d="M7.1 10.4h12.9" />
                  <path class="cart-slat" d="M9.6 6.6v8.8M13 6.6v8.8M16.4 6.6v8.8" />
                  <path d="M9.2 15.3 7.6 18.5h10.2l-1.6-3.2" />
                  <circle class="cart-wheel" cx="8.5" cy="20.3" r="1.35" />
                  <circle class="cart-wheel" cx="17.3" cy="20.3" r="1.35" />
                </svg>
              </span>
              <p class="cart-empty-title">Tu carrito está vacío</p>
              <p class="cart-empty-text">Elige una salida en la tienda y añádela desde el detalle de la experiencia.</p>
            </div>
          } @else {
            @for (item of cart.items(); track item.id) {
              <article class="cart-item">
                <div class="cart-item-head">
                  <div class="min-w-0">
                    <p class="cart-item-title">{{ item.departure?.eventName ?? 'Salida' }}</p>
                    <p class="cart-item-meta">
                      @if (item.departure?.variantName) {
                        {{ item.departure?.variantName }} ·
                      }
                      {{ formatDate(item.departure?.startDatetime ?? undefined) }}
                      {{ formatTime(item.departure?.startDatetime ?? undefined) }}
                    </p>
                  </div>
                  <button
                    type="button"
                    class="cart-icon-button"
                    [disabled]="cart.mutating()"
                    (click)="cart.remove(item.id)"
                    [attr.aria-label]="'Eliminar ' + (item.departure?.eventName ?? 'salida')"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
                    </svg>
                  </button>
                </div>
                <div class="cart-item-foot">
                  <div class="cart-qty">
                    <button
                      type="button"
                      [disabled]="cart.mutating() || item.quantity <= 1"
                      (click)="cart.setQuantity(item.id, item.quantity - 1)"
                      aria-label="Reducir cantidad"
                    >
                      −
                    </button>
                    <span>{{ item.quantity }}</span>
                    <button
                      type="button"
                      [disabled]="cart.mutating() || item.quantity >= item.stock"
                      (click)="cart.setQuantity(item.id, item.quantity + 1)"
                      aria-label="Aumentar cantidad"
                    >
                      +
                    </button>
                  </div>
                  <div class="text-right">
                    <p class="cart-item-price">{{ formatPrice(item.total_price) }}</p>
                    <p class="cart-item-unit">{{ formatPrice(item.price) }} / plaza</p>
                  </div>
                </div>
                @if (item.quantity >= item.stock) {
                  <p class="cart-item-warning">No quedan más plazas disponibles para esta salida.</p>
                }
              </article>
            }
          }
        </div>

        @if (!cart.isEmpty()) {
          <footer class="cart-panel-footer">
            <div class="cart-total-row">
              <span>Total</span>
              <strong>{{ formatPrice(cart.total()) }}</strong>
            </div>
            <a
              [routerLink]="['/shop/cart']"
              class="button-primary w-full text-center"
              (click)="cart.close()"
            >
              Ver carrito en tu cesta
            </a>
            <button
              type="button"
              class="cart-clear-button"
              [disabled]="cart.mutating()"
              (click)="cart.clear()"
            >
              Vaciar carrito
            </button>
          </footer>
        }
      </aside>
    }
  `
})
export class CartPanel {
  protected readonly cart = inject(CartStore);
  protected readonly formatDate = formatDate;
  protected readonly formatPrice = formatPrice;
  protected readonly formatTime = formatTime;

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.cart.close();
  }
}

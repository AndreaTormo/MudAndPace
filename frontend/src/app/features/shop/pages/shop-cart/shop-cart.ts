import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CartItem } from '../../../../core/models/cart.model';
import { CartStore } from '../../../../core/stores/cart.store';
import { EmptyState } from '../../../../shared/components/empty-state/empty-state';
import { SkeletonLoader } from '../../../../shared/components/skeleton-loader/skeleton-loader';
import { formatDate, formatPrice, formatTime } from '../../../../shared/utils/format.util';

@Component({
  selector: 'app-shop-cart',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, EmptyState, SkeletonLoader],
  template: `
    <div class="shop-cart-page mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <nav class="mb-6 flex items-center gap-2 overflow-hidden text-sm text-gray-500">
        <a [routerLink]="['/shop']" class="shrink-0 hover:text-brand hover:underline">Shop</a>
        <span>/</span>
        <span class="truncate font-medium text-gray-800">Tu cesta</span>
      </nav>

      <header class="shop-cart-header mb-8">
        <p class="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Inscripciones</p>
        <h1 class="font-display mt-1 text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
          Tu cesta de experiencias
        </h1>
        <p class="mt-1 text-sm text-gray-500">
          Revisa las salidas seleccionadas antes de continuar. El pago se habilitará próximamente.
        </p>
      </header>

      @if (cart.loading()) {
        <app-skeleton-loader [count]="3" />
      } @else if (cart.isEmpty()) {
        <app-empty-state
          title="Tu cesta está vacía"
          message="Añade una salida desde el detalle de cualquier experiencia para verla aquí."
        >
          <a [routerLink]="['/shop/experiences']" class="button-primary">
            Explorar experiencias
          </a>
        </app-empty-state>
      } @else {
        <div class="shop-cart-grid grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <section class="shop-cart-items space-y-4" aria-label="Productos de la cesta">
            @for (item of cart.items(); track item.id) {
              <article class="shop-cart-item rounded-2xl border border-gray-200 bg-surface p-5 shadow-sm">
                <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div class="min-w-0">
                    <p class="text-xs font-semibold uppercase tracking-wide text-brand">
                      {{ item.departure?.variantName || 'Salida' }}
                    </p>
                    <h2 class="font-display mt-1 text-xl font-semibold text-gray-900">
                      {{ item.departure?.eventName || 'Experiencia' }}
                    </h2>
                    @if (item.departure?.startDatetime; as start) {
                      <p class="mt-1 text-sm text-gray-500">
                        {{ formatDate(start) }} · {{ formatTime(start) }}
                        @if (item.departure?.endDatetime; as end) {
                          → {{ formatTime(end) }}
                        }
                      </p>
                    }
                  </div>
                  <button
                    type="button"
                    class="shop-cart-remove self-start"
                    [disabled]="cart.mutating()"
                    (click)="remove(item)"
                    [attr.aria-label]="'Eliminar ' + (item.departure?.eventName || 'salida')"
                  >
                    Eliminar
                  </button>
                </div>

                <div class="shop-cart-item-foot mt-5 flex flex-col gap-4 border-t border-gray-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <div class="shop-cart-qty">
                    <button
                      type="button"
                      [disabled]="cart.mutating() || item.quantity <= 1"
                      (click)="changeQuantity(item, item.quantity - 1)"
                      aria-label="Reducir plazas"
                    >
                      −
                    </button>
                    <span>{{ item.quantity }}</span>
                    <button
                      type="button"
                      [disabled]="cart.mutating() || item.quantity >= item.stock"
                      (click)="changeQuantity(item, item.quantity + 1)"
                      aria-label="Aumentar plazas"
                    >
                      +
                    </button>
                  </div>
                  <div class="text-right">
                    <p class="text-lg font-bold text-brand">{{ formatPrice(item.total_price) }}</p>
                    <p class="text-xs text-gray-500">{{ formatPrice(item.price) }} / plaza</p>
                    @if (item.quantity >= item.stock) {
                      <p class="shop-cart-stock-warning">No quedan más plazas para esta salida.</p>
                    }
                  </div>
                </div>
              </article>
            }
          </section>

          <aside class="shop-cart-summary" aria-label="Resumen de la cesta">
            <div class="shop-summary-card rounded-2xl border border-gray-200 bg-surface/80 p-5 shadow-sm backdrop-blur-sm">
              <h2 class="font-display text-lg font-semibold text-gray-900">Resumen</h2>
              <dl class="mt-4 space-y-2 border-t border-gray-100 pt-4 text-sm">
                <div class="flex justify-between gap-2">
                  <dt class="text-gray-500">Plazas</dt>
                  <dd class="font-semibold text-gray-900">{{ cart.count() }}</dd>
                </div>
                <div class="flex justify-between gap-2">
                  <dt class="text-gray-500">Subtotal</dt>
                  <dd class="font-semibold text-gray-900">{{ formatPrice(cart.total()) }}</dd>
                </div>
              </dl>
              <div class="mt-4 flex items-end justify-between gap-2 border-t border-gray-100 pt-4">
                <span class="text-sm font-semibold text-gray-700">Total</span>
                <strong class="text-2xl font-bold text-brand">{{ formatPrice(cart.total()) }}</strong>
              </div>

              <section class="shop-payment-placeholder mt-5 rounded-xl border border-dashed border-gray-300 p-4">
                <h3 class="text-sm font-semibold text-gray-900">Finalizar inscripción</h3>
                <p class="mt-1 text-xs leading-relaxed text-gray-500">
                  La pasarela de pago todavía no está disponible. Puedes revisar tus plazas y volver
                  cuando esté lista.
                </p>
                <button type="button" class="button-primary mt-3 w-full opacity-60" disabled>
                  Pago próximamente
                </button>
                <a [routerLink]="['/shop']" class="button-secondary mt-2 block w-full text-center">
                  Comprar próximamente
                </a>
              </section>

              <button
                type="button"
                class="cart-clear-button mt-4"
                [disabled]="cart.mutating()"
                (click)="clear()"
              >
                Vaciar cesta
              </button>
            </div>
          </aside>
        </div>
      }
    </div>
  `
})
export class ShopCart {
  protected readonly cart = inject(CartStore);
  protected readonly formatDate = formatDate;
  protected readonly formatPrice = formatPrice;
  protected readonly formatTime = formatTime;

  protected async changeQuantity(item: CartItem, quantity: number): Promise<void> {
    if (quantity < 1) {
      return;
    }
    await this.cart.setQuantity(item.id, quantity);
  }

  protected async remove(item: CartItem): Promise<void> {
    await this.cart.remove(item.id);
  }

  protected async clear(): Promise<void> {
    await this.cart.clear();
  }
}

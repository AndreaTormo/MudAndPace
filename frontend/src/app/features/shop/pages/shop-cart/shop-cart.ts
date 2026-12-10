import { OnInit, ChangeDetectionStrategy, Component, ElementRef, OnDestroy, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { StripeCardElement } from '@stripe/stripe-js';
import { firstValueFrom } from 'rxjs';
import { Booking, CheckoutParticipant } from '../../../../core/models/booking.model';
import { CartItem } from '../../../../core/models/cart.model';
import { CheckoutService } from '../../../../core/services/checkout.service';
import { PaymentStripeService } from '../../../../core/services/payment_stripe.service';
import { CartStore } from '../../../../core/stores/cart.store';
import { EmptyState } from '../../../../shared/components/empty-state/empty-state';
import { SkeletonLoader } from '../../../../shared/components/skeleton-loader/skeleton-loader';
import { formatRemainingTime, isExpiredAt } from '../../../../shared/utils/countdown.util';
import {
  isValidDocumentId,
  isValidEmail,
  normalizeDocumentId
} from '../../../../shared/utils/document-id.util';
import { formatDate, formatPrice, formatTime } from '../../../../shared/utils/format.util';
import { environment } from '../../../../../environments/environment';

interface ParticipantDraft {
  firstName: string;
  lastName: string;
  documentId: string;
  birthDate: string;
  email: string;
  phone: string;
}

function emptyDraft(): ParticipantDraft {
  return { firstName: '', lastName: '', documentId: '', birthDate: '', email: '', phone: '' };
}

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
          Revisa las salidas seleccionadas, introduce los datos de cada participante y confirma tu
          reserva antes de realizar el pago.
        </p>
      </header>

      @if (!cart.lastCheckout() && pendingBooking(); as pending) {
        @if (!isExpiredAt(pending.expiresAt, nowMs())) {
          <section
            class="mb-8 flex flex-col gap-3 rounded-2xl border border-amber-300 bg-amber-50/80 p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between"
            role="status"
          >
            <div>
              <p class="text-xs font-semibold uppercase tracking-wide text-amber-800">
                Reserva pendiente de pago · {{ formatRemainingTime(pending.expiresAt, nowMs()) }}
              </p>
              <p class="mt-1 text-sm text-amber-900">
                Tienes una reserva pendiente ({{ pending.event?.name || pending.code }}) que expira a
                las {{ formatTime(pending.expiresAt ?? undefined) }}.
              </p>
            </div>
            <a [routerLink]="['/bookings']" class="button-primary shrink-0">
              Completar pago
            </a>
          </section>
        }
      }

      @if (cart.lastCheckout(); as checkout) {
        <section class="mb-8 rounded-2xl border border-brand/30 bg-brand/5 p-6 shadow-sm">
          <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <span class="badge bg-brand/15 text-brand">
                {{ checkout.payment.status === 'paid' ? 'Reserva confirmada' : 'Pendiente de pago' }}
              </span>
              <h2 class="font-display mt-2 text-xl font-semibold text-gray-900">
                Pedido {{ checkout.order.id }}
              </h2>
              <p class="mt-1 text-sm text-gray-600">
                {{ checkout.bookings.length }}
                {{ checkout.bookings.length === 1 ? 'plaza reservada' : 'plazas reservadas' }}
                · Total {{ formatPrice(checkout.order.amount) }}
              </p>
              @if (checkout.payment.status !== 'paid') {
                <p class="mt-1 text-xs font-medium text-amber-700">
                  @if (isExpiredAt(checkout.expiresAt, nowMs())) {
                    El tiempo de reserva ha expirado.
                  } @else {
                    Tiempo restante para pagar:
                    <strong class="font-mono">{{ formatRemainingTime(checkout.expiresAt, nowMs()) }}</strong>
                    (hasta {{ formatTime(checkout.expiresAt) }})
                  }
                </p>
              }
              @if (checkout.tickets.length) {
                <ul class="mt-3 space-y-1 text-sm text-gray-600">
                  @for (ticket of checkout.tickets; track ticket.id) {
                    <li>
                      Dorsal <strong>{{ ticket.bibNumber ?? '—' }}</strong>
                      @if (ticket.participant) {
                        · {{ ticket.participant.firstName }} {{ ticket.participant.lastName }}
                      }
                      <span class="ml-1 font-mono text-xs text-gray-400">{{ ticket.code }}</span>
                    </li>
                  }
                </ul>
              }
            </div>
            <div class="flex flex-col gap-3 sm:min-w-[20rem]">
              @if (checkout.payment.status !== 'paid') {
                <div class="rounded-xl border border-gray-200 bg-surface p-3 shadow-xs">
                  <p class="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
                    Método de pago
                  </p>
                  <div class="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <button
                      type="button"
                      [class]="methodClass('stripe')"
                      (click)="selectMethod('stripe')"
                    >
                      Tarjeta (Stripe)
                    </button>
                    @if (simulatedPaymentsEnabled) {
                      <button
                        type="button"
                        [class]="methodClass('paypal')"
                        (click)="selectMethod('paypal')"
                      >
                        PayPal
                        <span class="ml-1 text-[10px] font-semibold uppercase tracking-wide opacity-80">
                          Simulado
                        </span>
                      </button>
                      <button
                        type="button"
                        [class]="methodClass('google_pay')"
                        (click)="selectMethod('google_pay')"
                      >
                        Google Pay
                        <span class="ml-1 text-[10px] font-semibold uppercase tracking-wide opacity-80">
                          Simulado
                        </span>
                      </button>
                    }
                  </div>

                  @if (selectedMethod() === 'stripe') {
                    <div
                      #stripeCardContainer
                      class="mt-2 rounded-lg border border-gray-300 bg-white px-3 py-2.5"
                    ></div>
                  } @else {
                    <p class="mt-2 text-xs leading-relaxed text-gray-500">
                      Pago simulado con {{ methodLabel() }}. No se realizará ningún cargo real.
                    </p>
                  }

                  @if (cardMountError() || cart.paymentError()) {
                    <p class="mt-2 text-xs font-medium text-red-600" role="alert">
                      {{ cardMountError() || cart.paymentError() }}
                    </p>
                  }
                </div>
              }
              <div class="flex flex-wrap gap-2">
                @if (checkout.payment.status !== 'paid') {
                  @if (selectedMethod() === 'stripe') {
                    <button
                      type="button"
                      class="button-primary"
                      [disabled]="cart.confirmingPayment() || !cardReady() || isExpiredAt(checkout.expiresAt, nowMs())"
                      (click)="confirmPayment()"
                    >
                      {{ cart.confirmingPayment() ? 'Procesando pago...' : 'Pagar con tarjeta' }}
                    </button>
                  } @else {
                    <button
                      type="button"
                      class="button-primary"
                      [disabled]="cart.confirmingPayment() || isExpiredAt(checkout.expiresAt, nowMs())"
                      (click)="confirmSimulatedPayment()"
                    >
                      {{
                        cart.confirmingPayment()
                          ? 'Procesando pago...'
                          : 'Pagar con ' + methodLabel() + ' (simulado)'
                      }}
                    </button>
                  }
                }
                <a [routerLink]="['/bookings']" class="button-secondary">
                  Ver mis reservas
                </a>
                <button type="button" class="button-secondary" (click)="cart.clearLastCheckout()">
                  Cerrar aviso
                </button>
              </div>
            </div>
          </div>
        </section>
      }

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

                <section class="mt-5 border-t border-gray-100 pt-4" aria-label="Datos de los participantes">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <h3 class="text-sm font-semibold text-gray-900">Datos de los participantes</h3>
                    <span class="text-xs text-gray-500">
                      {{ item.quantity }} {{ item.quantity === 1 ? 'dorsal' : 'dorsales' }}
                    </span>
                  </div>
                  <div class="mt-3 space-y-4">
                    @for (draft of draftsFor(item.id); track $index; let index = $index) {
                      <fieldset class="rounded-xl border border-gray-200 bg-gray-50/60 p-4">
                        <legend class="px-1 text-xs font-semibold uppercase tracking-wide text-brand">
                          Dorsal {{ index + 1 }}
                        </legend>
                        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <label class="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
                            <span>Nombre *</span>
                            <input
                              type="text"
                              class="rounded-lg border border-gray-300 bg-surface px-3 py-2 text-sm font-normal normal-case tracking-normal text-gray-800 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
                              [value]="draft.firstName"
                              (input)="updateParticipant(item.id, index, 'firstName', $event)"
                              placeholder="Nombre"
                              autocomplete="given-name"
                            />
                          </label>
                          <label class="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
                            <span>Apellidos *</span>
                            <input
                              type="text"
                              class="rounded-lg border border-gray-300 bg-surface px-3 py-2 text-sm font-normal normal-case tracking-normal text-gray-800 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
                              [value]="draft.lastName"
                              (input)="updateParticipant(item.id, index, 'lastName', $event)"
                              placeholder="Apellidos"
                              autocomplete="family-name"
                            />
                          </label>
                          <label class="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
                            <span>DNI / NIE / Pasaporte *</span>
                            <input
                              type="text"
                              class="rounded-lg border border-gray-300 bg-surface px-3 py-2 text-sm font-normal normal-case tracking-normal text-gray-800 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
                              [value]="draft.documentId"
                              (input)="updateParticipant(item.id, index, 'documentId', $event)"
                              placeholder="DNI, NIE o pasaporte"
                              maxlength="40"
                            />
                          </label>
                          <label class="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
                            <span>Fecha de nacimiento</span>
                            <input
                              type="date"
                              class="rounded-lg border border-gray-300 bg-surface px-3 py-2 text-sm font-normal normal-case tracking-normal text-gray-800 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
                              [value]="draft.birthDate"
                              (input)="updateParticipant(item.id, index, 'birthDate', $event)"
                            />
                          </label>
                          <label class="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
                            <span>Correo para recibir el dorsal *</span>
                            <input
                              type="email"
                              class="rounded-lg border border-gray-300 bg-surface px-3 py-2 text-sm font-normal normal-case tracking-normal text-gray-800 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
                              [value]="draft.email"
                              (input)="updateParticipant(item.id, index, 'email', $event)"
                              placeholder="correo@ejemplo.com"
                              autocomplete="email"
                              maxlength="254"
                              required
                            />
                          </label>
                          <label class="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
                            <span>Teléfono</span>
                            <input
                              type="tel"
                              class="rounded-lg border border-gray-300 bg-surface px-3 py-2 text-sm font-normal normal-case tracking-normal text-gray-800 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
                              [value]="draft.phone"
                              (input)="updateParticipant(item.id, index, 'phone', $event)"
                              placeholder="+34 600 000 000"
                              autocomplete="tel"
                            />
                          </label>
                        </div>
                      </fieldset>
                    }
                  </div>
                </section>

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

              <section class="shop-payment-placeholder mt-5 rounded-xl border border-gray-200 p-4">
                <h3 class="text-sm font-semibold text-gray-900">Finalizar inscripción</h3>
                <p class="mt-1 text-xs leading-relaxed text-gray-500">
                  Bloquearemos tus plazas durante 15 minutos para que puedas confirmar el pago. El
                  número de dorsal se asigna al generar la reserva.
                </p>
                <button
                  type="button"
                  class="button-primary mt-3 w-full"
                  [disabled]="cart.mutating()"
                  (click)="checkout()"
                >
                  {{ cart.mutating() ? 'Procesando...' : 'Reservar plazas' }}
                </button>
                @if (formError()) {
                  <p class="mt-2 text-xs font-medium text-red-600" role="alert">{{ formError() }}</p>
                }
                <a [routerLink]="['/shop']" class="button-secondary mt-2 block w-full text-center">
                  Seguir comprando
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
export class ShopCart implements OnInit, OnDestroy {
  protected readonly cart = inject(CartStore);
  private readonly checkoutService = inject(CheckoutService);
  private readonly stripePayment = inject(PaymentStripeService);
  protected readonly formatDate = formatDate;
  protected readonly formatPrice = formatPrice;
  protected readonly formatTime = formatTime;
  protected readonly formatRemainingTime = formatRemainingTime;
  protected readonly isExpiredAt = isExpiredAt;

  protected readonly stripeCardContainer =
    viewChild<ElementRef<HTMLElement>>('stripeCardContainer');
  protected readonly drafts = signal<Record<string, ParticipantDraft[]>>({});
  protected readonly pendingBooking = signal<Booking | null>(null);
  protected readonly nowMs = signal(Date.now());
  protected readonly formError = signal<string | null>(null);
  protected readonly cardReady = signal(false);
  protected readonly cardMountError = signal<string | null>(null);
  protected readonly simulatedPaymentsEnabled = environment.simulatedPaymentsEnabled;
  protected readonly selectedMethod = signal<'stripe' | 'paypal' | 'google_pay'>('stripe');
  private cardElement: StripeCardElement | null = null;
  private mountedOrderId: string | null = null;
  private countdownTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    effect(
      () => {
        const items = this.cart.items();
        untracked(() => {
          const current = this.drafts();
          const next: Record<string, ParticipantDraft[]> = {};
          for (const item of items) {
            const existing = current[item.id] ?? [];
            next[item.id] = Array.from(
              { length: item.quantity },
              (_, index) => existing[index] ?? emptyDraft()
            );
          }
          this.drafts.set(next);
        });
      },
      { allowSignalWrites: true }
    );

    effect(
      () => {
        const checkout = this.cart.lastCheckout();
        const containerRef = this.stripeCardContainer();
        const needsCard = Boolean(
          checkout &&
            checkout.payment.status !== 'paid' &&
            this.selectedMethod() === 'stripe' &&
            containerRef
        );

        untracked(() => {
          if (!needsCard) {
            this.unmountCard();
            return;
          }
          if (checkout && containerRef && this.mountedOrderId !== checkout.order.id) {
            void this.mountCard(checkout.order.id, containerRef.nativeElement);
          }
        });
      },
      { allowSignalWrites: true }
    );
  }

  ngOnInit(): void {
    this.countdownTimer = setInterval(() => {
      this.nowMs.set(Date.now());
    }, 1000);
    void this.loadPendingBooking();
  }

  ngOnDestroy(): void {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
    this.unmountCard();
  }

  private async loadPendingBooking(): Promise<void> {
    if (this.cart.lastCheckout()) return;
    try {
      const result = await firstValueFrom(
        this.checkoutService.listMine({
          page: 1,
          pageSize: 1,
          status: 'pending_payment',
          sort: 'desc'
        })
      );
      this.pendingBooking.set(result.data[0] ?? null);
    } catch {
      this.pendingBooking.set(null);
    }
  }

  private async mountCard(orderId: string, container: HTMLElement): Promise<void> {
    this.unmountCard();
    this.mountedOrderId = orderId;
    this.cardMountError.set(null);

    try {
      const card = await this.stripePayment.mountCardElement(container);
      if (this.mountedOrderId !== orderId) {
        card.destroy();
        return;
      }
      this.cardElement = card;
      this.cardReady.set(true);
    } catch (error) {
      this.cardReady.set(false);
      this.cardMountError.set(
        error instanceof Error ? error.message : 'No se pudo cargar el formulario de tarjeta.'
      );
    }
  }

  private unmountCard(): void {
    if (this.cardElement) {
      this.cardElement.destroy();
      this.cardElement = null;
    }
    this.mountedOrderId = null;
    this.cardReady.set(false);
  }

  protected draftsFor(itemId: string): ParticipantDraft[] {
    return this.drafts()[itemId] ?? [];
  }

  protected updateParticipant(
    itemId: string,
    index: number,
    field: keyof ParticipantDraft,
    event: Event
  ): void {
    const value = (event.target as HTMLInputElement).value;
    this.drafts.update((current) => {
      const list = [...(current[itemId] ?? [])];
      const draft = { ...(list[index] ?? emptyDraft()), [field]: value };
      list[index] = draft;
      return { ...current, [itemId]: list };
    });
  }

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
    this.formError.set(null);
    await this.cart.clear();
  }

  protected async checkout(): Promise<void> {
    const participants: CheckoutParticipant[] = [];
    const drafts = this.drafts();

    for (const item of this.cart.items()) {
      const list = drafts[item.id] ?? [];
      if (list.length !== item.quantity) {
        this.formError.set('Faltan datos de algún participante. Revisa la cesta.');
        return;
      }

      for (const draft of list) {
        const firstName = draft.firstName.trim();
        const lastName = draft.lastName.trim();
        const documentId = normalizeDocumentId(draft.documentId);
        const email = draft.email.trim();
        if (!firstName || !lastName || !documentId) {
          this.formError.set(
            'Completa nombre, apellidos y documento de todos los participantes antes de reservar.'
          );
          return;
        }

        if (!isValidDocumentId(documentId)) {
          this.formError.set(
            'Introduce un DNI/NIE válido o un pasaporte alfanumérico de 5 a 20 caracteres.'
          );
          return;
        }

        if (!email) {
          this.formError.set('Indica un correo para recibir el dorsal de cada participante.');
          return;
        }

        if (!isValidEmail(email)) {
          this.formError.set('Introduce un correo electrónico válido.');
          return;
        }

        participants.push({
          departureId: item.departure_id,
          firstName,
          lastName,
          documentId,
          email,
          ...(draft.birthDate ? { birthDate: draft.birthDate } : {}),
          ...(draft.phone.trim() ? { phone: draft.phone.trim() } : {})
        });
      }
    }

    this.formError.set(null);
    await this.cart.checkout(participants);
  }

  protected selectMethod(method: 'stripe' | 'paypal' | 'google_pay'): void {
    if (this.selectedMethod() === method) return;
    this.selectedMethod.set(method);
    this.cardMountError.set(null);
    this.cart.clearPaymentError();
  }

  protected methodLabel(): string {
    const labels = {
      stripe: 'tarjeta',
      paypal: 'PayPal',
      google_pay: 'Google Pay'
    } as const;
    return labels[this.selectedMethod()];
  }

  protected methodClass(method: 'stripe' | 'paypal' | 'google_pay'): string {
    const base = 'rounded-lg border px-3 py-2 text-xs font-semibold transition-colors';
    if (this.selectedMethod() === method) {
      return `${base} border-brand bg-brand text-white`;
    }
    return `${base} border-gray-300 bg-surface text-gray-700 hover:bg-gray-50`;
  }

  protected async confirmPayment(): Promise<void> {
    if (!this.cardElement) return;
    await this.cart.payLastCheckoutWithStripe(this.cardElement);
  }

  protected async confirmSimulatedPayment(): Promise<void> {
    if (this.selectedMethod() === 'paypal') {
      await this.cart.payLastCheckoutWithPaypal();
      return;
    }
    if (this.selectedMethod() === 'google_pay') {
      await this.cart.payLastCheckoutWithGooglePay();
    }
  }
}

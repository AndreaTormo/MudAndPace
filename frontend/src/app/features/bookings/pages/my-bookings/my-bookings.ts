import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  effect,
  inject,
  signal,
  untracked,
  viewChild
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { StripeCardElement } from '@stripe/stripe-js';
import { Booking, BookingStatus } from '../../../../core/models/booking.model';
import { PaymentStripeService } from '../../../../core/services/payment_stripe.service';
import { BookingsStore } from '../../../../core/stores/bookings.store';
import { EmptyState } from '../../../../shared/components/empty-state/empty-state';
import { ErrorState } from '../../../../shared/components/error-state/error-state';
import { Pagination } from '../../../../shared/components/pagination/pagination';
import { SkeletonLoader } from '../../../../shared/components/skeleton-loader/skeleton-loader';
import { formatRemainingTime, isExpiredAt } from '../../../../shared/utils/countdown.util';
import { formatDate, formatPrice, formatTime } from '../../../../shared/utils/format.util';

@Component({
  selector: 'app-my-bookings',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, SkeletonLoader, EmptyState, ErrorState, Pagination],
  template: `
    <div class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div class="mb-8">
        <nav class="mb-4 flex flex-wrap items-center gap-2 text-sm text-gray-500">
          <a routerLink="/shop" class="hover:text-gray-800 hover:underline">Shop</a>
          <span>/</span>
          <span class="font-medium text-gray-800">Mis reservas</span>
        </nav>
        <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 class="text-2xl font-semibold text-gray-900">Mis reservas</h1>
            <p class="mt-0.5 text-sm text-gray-500">
              Consulta el estado de tus inscripciones, pagos pendientes y plazas confirmadas.
            </p>
          </div>
          <a routerLink="/shop/experiences" class="button-secondary self-start">
            Explorar experiencias
          </a>
        </div>
      </div>

      <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-2">
          @for (option of statusOptions; track option.value) {
            <button type="button" [class]="filterClass(option.value)" (click)="store.setStatus(option.value)">
              {{ option.label }}
            </button>
          }
        </div>
        <button
          type="button"
          class="rounded-lg border border-gray-300 bg-surface px-3 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50 sm:text-sm"
          (click)="store.toggleSort()"
        >
          Fecha {{ store.sort() === 'asc' ? '↑ antiguas' : '↓ recientes' }}
        </button>
      </div>

      @if (store.loading()) {
        <app-skeleton-loader [count]="3" />
      } @else if (store.error()) {
        <app-error-state [message]="store.error()!" (retry)="load()" />
      } @else if (store.isEmpty()) {
        <app-empty-state
          title="No tienes reservas"
          message="Añade una salida al carrito y completa el checkout para ver tus reservas aquí."
        >
          <a routerLink="/shop/experiences" class="button-primary">Explorar experiencias</a>
        </app-empty-state>
      } @else {
        <div class="space-y-4">
          @for (booking of store.bookings(); track booking.id) {
            <article class="rounded-2xl border border-gray-200 bg-surface/80 p-5 shadow-sm backdrop-blur-sm">
              <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="font-mono text-xs font-semibold text-gray-500">{{ booking.code }}</span>
                    <span [class]="statusClass(booking.status)">{{ statusLabel(booking.status) }}</span>
                    @if (booking.variantName) {
                      <span class="badge bg-brand/10 text-brand">{{ booking.variantName }}</span>
                    }
                    @if (booking.bibNumber) {
                      <span class="badge bg-gray-100 text-gray-700">Dorsal {{ booking.bibNumber }}</span>
                    }
                  </div>
                  <h2 class="mt-2 text-lg font-semibold text-gray-900">
                    {{ booking.event?.name || 'Experiencia' }}
                  </h2>
                  @if (booking.participant) {
                    <p class="mt-0.5 text-sm text-gray-600">
                      {{ booking.participant.firstName }} {{ booking.participant.lastName }}
                      <span class="text-gray-400">·</span>
                      {{ booking.participant.documentId }}
                    </p>
                  }
                  @if (booking.departure?.startDatetime; as start) {
                    <p class="mt-0.5 text-sm text-gray-500">
                      Salida: {{ formatDate(start) }} · {{ formatTime(start) }}
                    </p>
                  }
                  @if (booking.status === 'pending_payment' && booking.expiresAt) {
                    <p class="mt-1 text-xs font-medium text-amber-700">
                      @if (isExpiredAt(booking.expiresAt, nowMs())) {
                        Reserva expirada
                      } @else {
                        Expira en <strong class="font-mono">{{ formatRemainingTime(booking.expiresAt, nowMs()) }}</strong>
                        ({{ formatDate(booking.expiresAt) }} · {{ formatTime(booking.expiresAt) }})
                      }
                    </p>
                  }
                </div>

                <div class="flex flex-col items-start gap-2 sm:items-end">
                  <p class="text-xl font-bold text-brand">{{ formatPrice(booking.amount) }}</p>
                  @if (booking.status === 'pending_payment' && booking.orderId) {
                    @if (activeOrderId() === booking.orderId) {
                      <div class="w-full min-w-[18rem] rounded-xl border border-gray-200 bg-surface p-3 shadow-xs">
                        <p class="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
                          Pago con tarjeta (Stripe)
                        </p>
                        <div
                          #bookingStripeCard
                          class="rounded-lg border border-gray-300 bg-white px-3 py-2.5"
                        ></div>
                        @if (cardMountError() || store.paymentError()) {
                          <p class="mt-2 text-xs font-medium text-red-600" role="alert">
                            {{ cardMountError() || store.paymentError() }}
                          </p>
                        }
                        <div class="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            class="button-primary"
                            [disabled]="store.confirmingOrderId() === booking.orderId || !cardReady() || isExpiredAt(booking.expiresAt, nowMs())"
                            (click)="submitStripePayment(booking.orderId)"
                          >
                            {{
                              store.confirmingOrderId() === booking.orderId
                                ? 'Procesando pago...'
                                : 'Pagar ahora'
                            }}
                          </button>
                          <button
                            type="button"
                            class="button-secondary"
                            [disabled]="store.confirmingOrderId() === booking.orderId"
                            (click)="closePaymentPanel()"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    } @else {
                      <button
                        type="button"
                        class="button-primary"
                        [disabled]="store.confirmingOrderId() !== null || isExpiredAt(booking.expiresAt, nowMs())"
                        (click)="openPaymentPanel(booking)"
                      >
                        Pagar con tarjeta
                      </button>
                    }
                  }
                </div>
              </div>
            </article>
          }
        </div>

        <div class="mt-6">
          <app-pagination
            [pagination]="store.pagination()"
            label="reservas"
            (pageChange)="store.setPage($event)"
          />
        </div>
      }
    </div>
  `
})
export class MyBookingsPage implements OnInit, OnDestroy {
  protected readonly store = inject(BookingsStore);
  private readonly stripePayment = inject(PaymentStripeService);
  protected readonly formatDate = formatDate;
  protected readonly formatTime = formatTime;
  protected readonly formatPrice = formatPrice;
  protected readonly formatRemainingTime = formatRemainingTime;
  protected readonly isExpiredAt = isExpiredAt;

  protected readonly bookingStripeCard = viewChild<ElementRef<HTMLElement>>('bookingStripeCard');
  protected readonly activeOrderId = signal<string | null>(null);
  protected readonly nowMs = signal(Date.now());
  protected readonly cardReady = signal(false);
  protected readonly cardMountError = signal<string | null>(null);
  private cardElement: StripeCardElement | null = null;
  private mountedOrderId: string | null = null;
  private countdownTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    effect(
      () => {
        const orderId = this.activeOrderId();
        const containerRef = this.bookingStripeCard();
        untracked(() => {
          if (!orderId || !containerRef) {
            this.unmountCard();
            return;
          }
          if (this.mountedOrderId !== orderId) {
            void this.mountCard(orderId, containerRef.nativeElement);
          }
        });
      },
      { allowSignalWrites: true }
    );
  }

  protected readonly statusOptions = [
    { value: '', label: 'Todas' },
    { value: 'pending_payment', label: 'Pendiente de pago' },
    { value: 'confirmed', label: 'Confirmadas' },
    { value: 'expired', label: 'Expiradas' },
    { value: 'cancelled', label: 'Canceladas' }
  ];

  ngOnInit(): void {
    this.countdownTimer = setInterval(() => {
      this.nowMs.set(Date.now());
    }, 1000);
    void this.store.load(1);
  }

  ngOnDestroy(): void {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
    this.unmountCard();
  }

  protected load(): void {
    void this.store.load();
  }

  protected openPaymentPanel(booking: Booking): void {
    this.store.clearPaymentError();
    this.cardMountError.set(null);
    this.activeOrderId.set(booking.orderId);
  }

  protected closePaymentPanel(): void {
    this.activeOrderId.set(null);
    this.store.clearPaymentError();
    this.unmountCard();
  }

  protected async submitStripePayment(orderId: string): Promise<void> {
    if (!this.cardElement) return;
    const paid = await this.store.payOrderWithStripe(orderId, this.cardElement);
    if (paid) {
      this.closePaymentPanel();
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

  protected filterClass(value: string): string {
    const base = 'rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm';
    if (this.store.status() === value) {
      return `${base} border-brand bg-brand text-white hover:bg-brand/90 dark:text-night`;
    }
    return `${base} border-gray-300 bg-surface text-gray-700 hover:bg-gray-50`;
  }

  protected statusLabel(status: BookingStatus): string {
    const labels: Record<BookingStatus, string> = {
      pending_payment: 'Pendiente de pago',
      confirmed: 'Confirmada',
      expired: 'Expirada',
      cancelled: 'Cancelada'
    };
    return labels[status] ?? status;
  }

  protected statusClass(status: BookingStatus): string {
    switch (status) {
      case 'confirmed':
        return 'badge badge-active';
      case 'pending_payment':
        return 'badge badge-draft';
      case 'expired':
        return 'badge bg-red-100 text-red-800';
      default:
        return 'badge badge-inactive';
    }
  }
}

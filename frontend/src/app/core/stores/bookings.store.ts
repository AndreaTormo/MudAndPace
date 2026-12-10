import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { StripeCardElement } from '@stripe/stripe-js';
import { firstValueFrom } from 'rxjs';
import { ApiErrorBody } from '../models/api.model';
import { Booking } from '../models/booking.model';
import { PaginationMeta } from '../models/pagination.model';
import { CheckoutService } from '../services/checkout.service';
import { PaymentStripeService } from '../services/payment_stripe.service';

const PAGE_SIZE = 10;

function emptyPagination(): PaginationMeta {
  return { total: 0, page: 1, limit: PAGE_SIZE, totalPages: 0 };
}

@Injectable({ providedIn: 'root' })
export class BookingsStore {
  private readonly checkoutService = inject(CheckoutService);
  private readonly stripePayment = inject(PaymentStripeService);

  private readonly _bookings = signal<Booking[]>([]);
  private readonly _pagination = signal<PaginationMeta>(emptyPagination());
  private readonly _loading = signal(false);
  private readonly _confirmingOrderId = signal<string | null>(null);
  private readonly _paymentError = signal<string | null>(null);
  private readonly _error = signal<string | null>(null);
  private readonly _status = signal('');
  private readonly _sort = signal<'asc' | 'desc'>('desc');
  private readonly pendingConfirmKeys = new Map<string, string>();
  private loadToken = 0;

  readonly bookings = this._bookings.asReadonly();
  readonly pagination = this._pagination.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly confirmingOrderId = this._confirmingOrderId.asReadonly();
  readonly paymentError = this._paymentError.asReadonly();
  readonly error = this._error.asReadonly();
  readonly status = this._status.asReadonly();
  readonly sort = this._sort.asReadonly();

  readonly isEmpty = computed(
    () => !this._loading() && !this._error() && this._bookings().length === 0
  );

  async load(page: number = this._pagination().page): Promise<void> {
    const token = ++this.loadToken;
    this._loading.set(true);
    this._error.set(null);

    try {
      const result = await firstValueFrom(
        this.checkoutService.listMine({
          page,
          pageSize: PAGE_SIZE,
          status: this._status() || undefined,
          sort: this._sort()
        })
      );
      if (token !== this.loadToken) return;
      this._bookings.set(result.data);
      this._pagination.set(result.pagination);
    } catch {
      if (token === this.loadToken) {
        this._error.set('No se han podido cargar tus reservas. Inténtalo de nuevo.');
      }
    } finally {
      if (token === this.loadToken) {
        this._loading.set(false);
      }
    }
  }

  async payOrderWithStripe(orderId: string, cardElement: StripeCardElement): Promise<boolean> {
    if (!orderId || this._confirmingOrderId()) return false;
    this._confirmingOrderId.set(orderId);
    this._paymentError.set(null);

    try {
      const intent = await firstValueFrom(this.stripePayment.createStripeIntent(orderId));
      if (intent.status !== 'succeeded') {
        await this.stripePayment.confirmCardPayment(intent.clientSecret, cardElement);
      }

      const confirmKey =
        this.pendingConfirmKeys.get(orderId) ??
        globalThis.crypto?.randomUUID?.() ??
        `pay-${Date.now()}`;
      this.pendingConfirmKeys.set(orderId, confirmKey);

      await firstValueFrom(this.stripePayment.confirmStripeOrderPayment(orderId, confirmKey));
      this.pendingConfirmKeys.delete(orderId);
      await this.load(this._pagination().page);
      return true;
    } catch (error) {
      this._paymentError.set(this.extractPaymentError(error));
      await this.load(this._pagination().page);
      return false;
    } finally {
      this._confirmingOrderId.set(null);
    }
  }

  clearPaymentError(): void {
    this._paymentError.set(null);
  }

  private extractPaymentError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const body = error.error as ApiErrorBody | null | undefined;
      if (body?.error?.message) return body.error.message;
      if (error.status === 0) return 'Error de conexión. Puedes reintentar el pago sin duplicar cargos.';
    }
    if (error instanceof Error && error.message) {
      return error.message;
    }
    return 'No se pudo completar el pago con tarjeta. Inténtalo de nuevo.';
  }

  setStatus(status: string): void {
    if (this._status() === status) return;
    this._status.set(status);
    void this.load(1);
  }

  toggleSort(): void {
    this._sort.update((value) => (value === 'asc' ? 'desc' : 'asc'));
    void this.load(1);
  }

  setPage(page: number): void {
    void this.load(page);
  }
}

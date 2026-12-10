import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { StripeCardElement } from '@stripe/stripe-js';
import { firstValueFrom } from 'rxjs';
import { ApiErrorBody } from '../models/api.model';
import {
  CheckoutParticipant,
  CheckoutResult,
  PaymentConfirmResult
} from '../models/booking.model';
import { AuthStore } from '../stores/auth.store';
import { Cart, EMPTY_CART } from '../models/cart.model';
import { CheckoutService } from '../services/checkout.service';
import { PaymentGoogleService } from '../services/payment_google.service';
import { PaymentPaypalService } from '../services/payment_paypal.service';
import { PaymentStripeService } from '../services/payment_stripe.service';

@Injectable({ providedIn: 'root' })
export class CartStore {
  private readonly checkoutService = inject(CheckoutService);
  private readonly stripePayment = inject(PaymentStripeService);
  private readonly paypalPayment = inject(PaymentPaypalService);
  private readonly googlePayment = inject(PaymentGoogleService);
  private readonly auth = inject(AuthStore);

  private readonly _cart = signal<Cart>(EMPTY_CART);
  private readonly _loading = signal(false);
  private readonly _mutating = signal(false);
  private readonly _confirmingPayment = signal(false);
  private readonly _paymentError = signal<string | null>(null);
  private readonly _lastCheckout = signal<CheckoutResult | null>(null);
  private readonly _open = signal(false);
  private loadedUserId: string | null = null;
  private failedUserId: string | null = null;
  private pendingKey: string | null = null;
  private pendingSignature: string | null = null;
  private readonly pendingConfirmKeys = new Map<string, string>();

  readonly items = computed(() => this._cart().items);
  readonly count = computed(() => this._cart().total_items);
  readonly total = computed(() => this._cart().total);
  readonly isEmpty = computed(() => this._cart().items.length === 0);
  readonly loading = this._loading.asReadonly();
  readonly mutating = this._mutating.asReadonly();
  readonly confirmingPayment = this._confirmingPayment.asReadonly();
  readonly paymentError = this._paymentError.asReadonly();
  readonly lastCheckout = this._lastCheckout.asReadonly();
  readonly isOpen = this._open.asReadonly();

  constructor() {
    effect(() => {
      const user = this.auth.user();
      if (!this.auth.ready() || !user || this.auth.isAdmin()) {
        this.reset();
        return;
      }
      if (this.loadedUserId !== user._id && this.failedUserId !== user._id) {
        untracked(() => {
          void this.load();
        });
      }
    }, { allowSignalWrites: true });
  }

  async load(force = false): Promise<void> {
    const user = this.auth.user();
    if (!user || this.auth.isAdmin() || this._loading()) return;
    if (!force && (this.loadedUserId === user._id || this.failedUserId === user._id)) return;

    this._loading.set(true);
    try {
      const cart = await firstValueFrom(this.checkoutService.get());
      if (this.auth.user()?._id === user._id) {
        this.apply(cart);
      }
    } catch {
      if (this.auth.user()?._id === user._id) {
        this.failedUserId = user._id;
      }
    } finally {
      this._loading.set(false);
    }
  }

  async add(departureId: string): Promise<boolean> {
    return this.mutate(
      (version, key) => this.checkoutService.addItem(departureId, version, key),
      true,
      `add:${departureId}`
    );
  }

  async setQuantity(itemId: string, quantity: number): Promise<void> {
    await this.mutate(
      (version, key) => this.checkoutService.setQuantity(itemId, quantity, version, key),
      false,
      `quantity:${itemId}:${quantity}`
    );
  }

  async remove(itemId: string): Promise<void> {
    await this.mutate(
      (version, key) => this.checkoutService.removeItem(itemId, version, key),
      false,
      `remove:${itemId}`
    );
  }

  async clear(): Promise<void> {
    await this.mutate((version, key) => this.checkoutService.clear(version, key), false, 'clear');
  }

  async checkout(participants: CheckoutParticipant[]): Promise<CheckoutResult | null> {
    if (this._mutating() || this._cart().items.length === 0) return null;

    const version = this._cart().version;
    const signature = `checkout:${version}:${this._cart().total_items}`;
    const canReuseKey = this.pendingKey !== null && this.pendingSignature === signature;
    const key = canReuseKey ? this.pendingKey! : this.newIdempotencyKey();
    this.pendingKey = key;
    this.pendingSignature = signature;
    this._mutating.set(true);

    try {
      const result = await firstValueFrom(
        this.checkoutService.checkout(version, key, participants, 'stripe')
      );
      this._paymentError.set(null);
      this._lastCheckout.set(result);
      this.pendingKey = null;
      this.pendingSignature = null;
      await this.load(true);
      return result;
    } catch (error) {
      const versionConflict = this.hasErrorCode(error, 'CART_VERSION_CONFLICT');
      const inProgress = this.hasErrorCode(error, 'IDEMPOTENCY_IN_PROGRESS');
      if (versionConflict) {
        await this.load(true);
      }
      if (!versionConflict && !inProgress) {
        this.pendingKey = null;
        this.pendingSignature = null;
      }
      return null;
    } finally {
      this._mutating.set(false);
    }
  }

  async payLastCheckoutWithStripe(cardElement: StripeCardElement): Promise<boolean> {
    const current = this._lastCheckout();
    const orderId = current?.order?.id;
    if (!orderId || this._confirmingPayment()) return false;

    this._confirmingPayment.set(true);
    this._paymentError.set(null);

    try {
      const intent = await firstValueFrom(this.stripePayment.createStripeIntent(orderId));
      if (intent.status !== 'succeeded') {
        await this.stripePayment.confirmCardPayment(intent.clientSecret, cardElement);
      }

      const keyId = `${orderId}:stripe`;
      const confirmKey = this.pendingConfirmKeys.get(keyId) ?? this.newIdempotencyKey();
      this.pendingConfirmKeys.set(keyId, confirmKey);

      const confirmed = await firstValueFrom(
        this.stripePayment.confirmStripeOrderPayment(orderId, confirmKey)
      );
      this.pendingConfirmKeys.delete(keyId);
      this.applyConfirmed(current, confirmed);
      return true;
    } catch (error) {
      this._paymentError.set(this.extractPaymentError(error));
      return false;
    } finally {
      this._confirmingPayment.set(false);
    }
  }

  async payLastCheckoutWithPaypal(): Promise<boolean> {
    return this.payLastCheckoutWithSimulated('paypal');
  }

  async payLastCheckoutWithGooglePay(): Promise<boolean> {
    return this.payLastCheckoutWithSimulated('google_pay');
  }

  private async payLastCheckoutWithSimulated(
    provider: 'paypal' | 'google_pay'
  ): Promise<boolean> {
    const current = this._lastCheckout();
    const orderId = current?.order?.id;
    if (!orderId || this._confirmingPayment()) return false;

    this._confirmingPayment.set(true);
    this._paymentError.set(null);

    try {
      await new Promise((resolve) => setTimeout(resolve, 600));

      const keyId = `${orderId}:${provider}`;
      const confirmKey = this.pendingConfirmKeys.get(keyId) ?? this.newIdempotencyKey();
      this.pendingConfirmKeys.set(keyId, confirmKey);

      const confirmed =
        provider === 'paypal'
          ? await firstValueFrom(this.paypalPayment.simulatePaypal(orderId, confirmKey))
          : await firstValueFrom(this.googlePayment.simulateGooglePay(orderId, confirmKey));

      this.pendingConfirmKeys.delete(keyId);
      this.applyConfirmed(current, confirmed);
      return true;
    } catch (error) {
      this._paymentError.set(this.extractPaymentError(error));
      return false;
    } finally {
      this._confirmingPayment.set(false);
    }
  }

  private applyConfirmed(current: CheckoutResult, confirmed: PaymentConfirmResult): void {
    this._lastCheckout.set({
      ...current,
      payment: confirmed.payment,
      order: confirmed.order ?? current.order,
      tickets: confirmed.tickets,
      bookings: confirmed.bookings
    });
  }

  clearLastCheckout(): void {
    this._lastCheckout.set(null);
  }

  clearPaymentError(): void {
    this._paymentError.set(null);
  }

  toggle(): void {
    this._open.update((open) => !open);
  }

  close(): void {
    this._open.set(false);
  }

  reset(): void {
    this._cart.set(EMPTY_CART);
    this.loadedUserId = null;
    this.failedUserId = null;
    this.pendingKey = null;
    this.pendingSignature = null;
    this._loading.set(false);
    this._mutating.set(false);
    this._confirmingPayment.set(false);
    this._paymentError.set(null);
    this._lastCheckout.set(null);
    this._open.set(false);
    this.pendingConfirmKeys.clear();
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

  private apply(cart: Cart): void {
    this._cart.set(cart);
    this.loadedUserId = this.auth.user()?._id ?? null;
    this.failedUserId = null;
  }

  private newIdempotencyKey(): string {
    const cryptoApi = globalThis.crypto as Crypto | undefined;
    if (cryptoApi?.randomUUID) {
      return cryptoApi.randomUUID();
    }
    return `cart-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  private hasErrorCode(error: unknown, code: string): boolean {
    const body = (error as HttpErrorResponse | null | undefined)?.error as
      | ApiErrorBody
      | null
      | undefined;
    return body?.error?.code === code;
  }

  private async mutate(
    request: (version: number, idempotencyKey: string) => ReturnType<CheckoutService['get']>,
    openOnSuccess = false,
    signature = ''
  ): Promise<boolean> {
    if (this._mutating()) return false;

    const version = this._cart().version;
    const canReuseKey = this.pendingKey !== null && this.pendingSignature === signature;
    const key = canReuseKey ? this.pendingKey! : this.newIdempotencyKey();
    this.pendingKey = key;
    this.pendingSignature = signature;
    this._mutating.set(true);

    try {
      const cart = await firstValueFrom(request(version, key));
      this.apply(cart);
      this.pendingKey = null;
      this.pendingSignature = null;
      if (openOnSuccess) this._open.set(true);
      return true;
    } catch (error) {
      const versionConflict = this.hasErrorCode(error, 'CART_VERSION_CONFLICT');
      const inProgress = this.hasErrorCode(error, 'IDEMPOTENCY_IN_PROGRESS');

      if (versionConflict) {
        await this.load(true);
      }
      if (!versionConflict && !inProgress) {
        this.pendingKey = null;
        this.pendingSignature = null;
      }
      return false;
    } finally {
      this._mutating.set(false);
    }
  }
}

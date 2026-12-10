import { HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Stripe, StripeCardElement, loadStripe } from '@stripe/stripe-js';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api.model';
import { PaymentConfirmResult, StripeIntentResult } from '../models/booking.model';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class PaymentStripeService {
  private readonly api = inject(ApiService);
  private stripePromise: Promise<Stripe | null> | null = null;

  createStripeIntent(orderId: string): Observable<StripeIntentResult> {
    return this.api
      .post<ApiResponse<StripeIntentResult>>(
        `payments_stripe/${encodeURIComponent(orderId)}/intent`,
        {}
      )
      .pipe(map((res) => res.data));
  }

  confirmStripeOrderPayment(
    orderId: string,
    idempotencyKey: string
  ): Observable<PaymentConfirmResult> {
    const headers = new HttpHeaders({
      'Idempotency-Key': idempotencyKey
    });
    return this.api
      .post<ApiResponse<PaymentConfirmResult>>(
        `payments_stripe/${encodeURIComponent(orderId)}/confirm`,
        {},
        headers
      )
      .pipe(map((res) => res.data));
  }

  async mountCardElement(container: HTMLElement): Promise<StripeCardElement> {
    const stripe = await this.getStripe();
    const elements = stripe.elements();
    const card = elements.create('card', {
      hidePostalCode: true,
      style: {
        base: {
          fontSize: '15px',
          color: '#1f2937',
          '::placeholder': {
            color: '#9ca3af'
          }
        },
        invalid: {
          color: '#dc2626'
        }
      }
    });
    card.mount(container);
    return card;
  }

  async confirmCardPayment(
    clientSecret: string,
    cardElement: StripeCardElement
  ): Promise<{ paymentIntentId: string; status: string }> {
    const stripe = await this.getStripe();
    const result = await stripe.confirmCardPayment(clientSecret, {
      payment_method: { card: cardElement }
    });

    if (result.error) {
      throw new Error(this.translateStripeError(result.error));
    }

    const intent = result.paymentIntent;
    if (!intent) {
      throw new Error('Stripe no devolvió el resultado del pago.');
    }

    if (intent.status === 'canceled') {
      throw new Error('El pago fue cancelado.');
    }

    if (intent.status !== 'succeeded') {
      throw new Error('El pago no se completó. Puedes intentarlo de nuevo.');
    }

    return {
      paymentIntentId: intent.id,
      status: intent.status
    };
  }

  private async getStripe(): Promise<Stripe> {
    const publicKey = environment.stripePublicKey?.trim();
    if (!publicKey) {
      throw new Error('Falta configurar stripePublicKey en el entorno del frontend.');
    }

    if (!this.stripePromise) {
      this.stripePromise = loadStripe(publicKey);
    }

    const stripe = await this.stripePromise;
    if (!stripe) {
      this.stripePromise = null;
      throw new Error('No se pudo inicializar Stripe.js. Revisa tu conexión e inténtalo de nuevo.');
    }
    return stripe;
  }

  private translateStripeError(error: { code?: string; message?: string; type?: string }): string {
    switch (error.code) {
      case 'card_declined':
        return 'La tarjeta ha sido rechazada. Prueba con otra tarjeta.';
      case 'insufficient_funds':
        return 'Fondos insuficientes en la tarjeta.';
      case 'expired_card':
        return 'La tarjeta está caducada.';
      case 'incorrect_cvc':
        return 'El código de seguridad (CVC) es incorrecto.';
      case 'incorrect_number':
        return 'El número de tarjeta no es válido.';
      case 'processing_error':
        return 'Error temporal procesando el pago. Inténtalo de nuevo.';
      case 'payment_intent_authentication_failure':
        return 'La autenticación 3D Secure fue cancelada o falló.';
      default:
        return error.message || 'No se pudo procesar el pago con tarjeta.';
    }
  }
}

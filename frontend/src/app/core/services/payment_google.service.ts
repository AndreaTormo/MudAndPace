import { HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiResponse } from '../models/api.model';
import { PaymentConfirmResult } from '../models/booking.model';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class PaymentGoogleService {
  private readonly api = inject(ApiService);

  simulateGooglePay(orderId: string, idempotencyKey: string): Observable<PaymentConfirmResult> {
    const headers = new HttpHeaders({
      'Idempotency-Key': idempotencyKey
    });
    return this.api
      .post<ApiResponse<PaymentConfirmResult>>(
        `payments_google/${encodeURIComponent(orderId)}/pay`,
        {},
        headers
      )
      .pipe(map((res) => res.data));
  }
}

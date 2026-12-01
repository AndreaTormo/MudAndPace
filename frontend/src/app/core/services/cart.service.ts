import { HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiResponse } from '../models/api.model';
import { Cart } from '../models/cart.model';
import { ApiService } from './api.service';

function extractCart(response: ApiResponse<Cart> | null | undefined): Cart {
  const data = response?.data;
  if (
    !data ||
    !Array.isArray(data.items) ||
    typeof data.total !== 'number' ||
    typeof data.total_items !== 'number' ||
    typeof data.version !== 'number'
  ) {
    throw new Error('INVALID_RESPONSE');
  }
  return data;
}

function mutationHeaders(version: number, idempotencyKey: string): HttpHeaders {
  return new HttpHeaders({
    'Idempotency-Key': idempotencyKey,
    'X-Expected-Version': String(version)
  });
}

@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly api = inject(ApiService);

  get(): Observable<Cart> {
    return this.api.get<ApiResponse<Cart>>('cart').pipe(map(extractCart));
  }

  addItem(departureId: string, version: number, idempotencyKey: string): Observable<Cart> {
    return this.api
      .post<ApiResponse<Cart>>(
        'cart/items',
        { departureId },
        mutationHeaders(version, idempotencyKey)
      )
      .pipe(map(extractCart));
  }

  setQuantity(
    itemId: string,
    quantity: number,
    version: number,
    idempotencyKey: string
  ): Observable<Cart> {
    return this.api
      .patch<ApiResponse<Cart>>(
        `cart/items/${encodeURIComponent(itemId)}`,
        { quantity },
        mutationHeaders(version, idempotencyKey)
      )
      .pipe(map(extractCart));
  }

  removeItem(itemId: string, version: number, idempotencyKey: string): Observable<Cart> {
    return this.api
      .delete<ApiResponse<Cart>>(
        `cart/items/${encodeURIComponent(itemId)}`,
        mutationHeaders(version, idempotencyKey)
      )
      .pipe(map(extractCart));
  }

  clear(version: number, idempotencyKey: string): Observable<Cart> {
    return this.api
      .delete<ApiResponse<Cart>>('cart', mutationHeaders(version, idempotencyKey))
      .pipe(map(extractCart));
  }
}

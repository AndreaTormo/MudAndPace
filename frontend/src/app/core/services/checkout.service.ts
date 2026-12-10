import { HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiResponse } from '../models/api.model';
import {
  Booking,
  BookingListParams,
  BookingListResult,
  CheckoutParticipant,
  CheckoutResult
} from '../models/booking.model';
import { Cart } from '../models/cart.model';
import {
  AdminListParams,
  AdminListResult,
  AdminSummary,
  Order,
  Payment,
  Ticket
} from '../models/order.model';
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
export class CheckoutService {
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

  checkout(
    version: number,
    idempotencyKey: string,
    participants: CheckoutParticipant[],
    method: 'simulated' | 'stripe' = 'stripe'
  ): Observable<CheckoutResult> {
    const headers = new HttpHeaders({
      'Idempotency-Key': idempotencyKey,
      'X-Expected-Version': String(version)
    });
    return this.api
      .post<ApiResponse<CheckoutResult>>('checkout', { method, participants }, headers)
      .pipe(map((res) => res.data));
  }

  listMine(params: BookingListParams): Observable<BookingListResult> {
    return this.fetchList('bookings', params);
  }

  listAdmin(params: BookingListParams): Observable<BookingListResult> {
    return this.fetchList('admin/bookings', params);
  }

  expireOverdue(): Observable<{ expiredOrders: number; expiredTickets: number }> {
    return this.api
      .post<ApiResponse<{ expiredOrders: number; expiredTickets: number }>>(
        'admin/bookings/expire',
        {}
      )
      .pipe(map((res) => res.data));
  }

  cancelAdminOrder(orderId: string): Observable<{ orderId: string; status: string; cancelledTickets: number }> {
    return this.api
      .post<ApiResponse<{ orderId: string; status: string; cancelledTickets: number }>>(
        `admin/orders/${encodeURIComponent(orderId)}/cancel`,
        {}
      )
      .pipe(map((res) => res.data));
  }

  listOrders(params: AdminListParams): Observable<AdminListResult<Order>> {
    return this.fetch<Order>('admin/orders', params);
  }

  listTickets(params: AdminListParams): Observable<AdminListResult<Ticket>> {
    return this.fetch<Ticket>('admin/tickets', params);
  }

  listPayments(params: AdminListParams): Observable<AdminListResult<Payment>> {
    return this.fetch<Payment>('admin/payments', params);
  }

  summary(): Observable<AdminSummary> {
    return this.api
      .get<ApiResponse<AdminSummary>>('admin/summary')
      .pipe(map((response) => response.data));
  }

  private fetchList(endpoint: string, params: BookingListParams): Observable<BookingListResult> {
    let httpParams = new HttpParams()
      .set('page', String(params.page))
      .set('pageSize', String(params.pageSize))
      .set('sort', params.sort ?? 'desc');
    if (params.status) {
      httpParams = httpParams.set('status', params.status);
    }
    if (params.search) {
      httpParams = httpParams.set('search', params.search);
    }

    return this.api
      .get<
        ApiResponse<Booking[]> & {
          pagination?: { total: number; page: number; pageSize: number; totalPages: number };
        }
      >(endpoint, httpParams)
      .pipe(
        map((response) => {
          const pagination = response.pagination;
          return {
            data: Array.isArray(response.data) ? response.data : [],
            pagination: {
              total: pagination?.total ?? 0,
              page: pagination?.page ?? params.page,
              limit: pagination?.pageSize ?? params.pageSize,
              totalPages: pagination?.totalPages ?? 0
            }
          };
        })
      );
  }

  private fetch<T>(
    endpoint: string,
    params: AdminListParams
  ): Observable<AdminListResult<T>> {
    let httpParams = new HttpParams()
      .set('page', String(params.page))
      .set('pageSize', String(params.pageSize))
      .set('sort', params.sort ?? 'desc');
    if (params.status) {
      httpParams = httpParams.set('status', params.status);
    }
    if (params.method) {
      httpParams = httpParams.set('method', params.method);
    }
    if (params.search) {
      httpParams = httpParams.set('search', params.search);
    }

    return this.api
      .get<ApiResponse<T[]> & { pagination?: { total: number; page: number; pageSize: number; totalPages: number } }>(
        endpoint,
        httpParams
      )
      .pipe(
        map((response) => {
          const pagination = response.pagination;
          return {
            data: Array.isArray(response.data) ? response.data : [],
            pagination: {
              total: pagination?.total ?? 0,
              page: pagination?.page ?? params.page,
              limit: pagination?.pageSize ?? params.pageSize,
              totalPages: pagination?.totalPages ?? 0
            }
          };
        })
      );
  }
}

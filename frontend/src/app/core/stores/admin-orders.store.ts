import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Booking } from '../models/booking.model';
import { AdminSummary, AdminTab, Order, Payment, Ticket } from '../models/order.model';
import { PaginationMeta } from '../models/pagination.model';
import { CheckoutService } from '../services/checkout.service';

const PAGE_SIZE = 10;

function emptyPagination(): PaginationMeta {
  return { total: 0, page: 1, limit: PAGE_SIZE, totalPages: 0 };
}

const EMPTY_SUMMARY: AdminSummary = {
  totalInvoiced: 0,
  orderCount: 0,
  ticketsIssued: 0,
  pendingPayments: 0
};

@Injectable({ providedIn: 'root' })
export class AdminOrdersStore {
  private readonly checkoutService = inject(CheckoutService);

  private readonly _activeTab = signal<AdminTab>('orders');
  private readonly _orders = signal<Order[]>([]);
  private readonly _tickets = signal<Ticket[]>([]);
  private readonly _payments = signal<Payment[]>([]);
  private readonly _bookings = signal<Booking[]>([]);
  private readonly _expiring = signal(false);
  private readonly _cancellingOrderId = signal<string | null>(null);
  private readonly _pagination = signal<PaginationMeta>(emptyPagination());
  private readonly _summary = signal<AdminSummary>(EMPTY_SUMMARY);
  private readonly _loading = signal(false);
  private readonly _error = signal<string | null>(null);
  private readonly _search = signal('');
  private readonly _status = signal('');
  private readonly _method = signal('');
  private readonly _sort = signal<'asc' | 'desc'>('desc');
  private loadToken = 0;

  readonly activeTab = this._activeTab.asReadonly();
  readonly orders = this._orders.asReadonly();
  readonly tickets = this._tickets.asReadonly();
  readonly payments = this._payments.asReadonly();
  readonly bookings = this._bookings.asReadonly();
  readonly expiring = this._expiring.asReadonly();
  readonly cancellingOrderId = this._cancellingOrderId.asReadonly();
  readonly pagination = this._pagination.asReadonly();
  readonly summary = this._summary.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();
  readonly search = this._search.asReadonly();
  readonly status = this._status.asReadonly();
  readonly method = this._method.asReadonly();
  readonly sort = this._sort.asReadonly();

  readonly isEmpty = computed(() => {
    if (this._loading() || this._error()) {
      return false;
    }
    const tab = this._activeTab();
    const rows =
      tab === 'orders'
        ? this._orders()
        : tab === 'tickets'
          ? this._tickets()
          : tab === 'payments'
            ? this._payments()
            : this._bookings();
    return rows.length === 0;
  });

  async load(page: number = this._pagination().page): Promise<void> {
    const token = ++this.loadToken;
    this._loading.set(true);
    this._error.set(null);

    const params = {
      page,
      pageSize: PAGE_SIZE,
      status: this._status() || undefined,
      method: this._method() || undefined,
      search: this._search().trim() || undefined,
      sort: this._sort()
    };

    try {
      const tab = this._activeTab();
      if (tab === 'orders') {
        const result = await firstValueFrom(this.checkoutService.listOrders(params));
        if (token !== this.loadToken) return;
        this._orders.set(result.data);
        this._pagination.set(result.pagination);
      } else if (tab === 'tickets') {
        const result = await firstValueFrom(this.checkoutService.listTickets(params));
        if (token !== this.loadToken) return;
        this._tickets.set(result.data);
        this._pagination.set(result.pagination);
      } else if (tab === 'payments') {
        const result = await firstValueFrom(this.checkoutService.listPayments(params));
        if (token !== this.loadToken) return;
        this._payments.set(result.data);
        this._pagination.set(result.pagination);
      } else {
        const result = await firstValueFrom(this.checkoutService.listAdmin(params));
        if (token !== this.loadToken) return;
        this._bookings.set(result.data);
        this._pagination.set(result.pagination);
      }
    } catch {
      if (token === this.loadToken) {
        this._error.set('No se han podido cargar los datos. Inténtalo de nuevo.');
      }
    } finally {
      if (token === this.loadToken) {
        this._loading.set(false);
      }
    }
  }

  async loadSummary(): Promise<void> {
    try {
      const summary = await firstValueFrom(this.checkoutService.summary());
      this._summary.set(summary);
    } catch {
      this._summary.set(EMPTY_SUMMARY);
    }
  }

  async expireOverdue(): Promise<{ expiredOrders: number; expiredTickets: number } | null> {
    if (this._expiring()) return null;
    this._expiring.set(true);
    try {
      const result = await firstValueFrom(this.checkoutService.expireOverdue());
      await Promise.all([this.load(1), this.loadSummary()]);
      return result;
    } catch {
      return null;
    } finally {
      this._expiring.set(false);
    }
  }

  async cancelOrder(orderId: string): Promise<boolean> {
    if (!orderId || this._cancellingOrderId()) return false;
    this._cancellingOrderId.set(orderId);
    try {
      await firstValueFrom(this.checkoutService.cancelAdminOrder(orderId));
      await Promise.all([this.load(this._pagination().page), this.loadSummary()]);
      return true;
    } catch {
      return false;
    } finally {
      this._cancellingOrderId.set(null);
    }
  }

  setTab(tab: AdminTab): void {
    if (this._activeTab() === tab) return;
    this._activeTab.set(tab);
    this._status.set('');
    this._method.set('');
    this._search.set('');
    this._sort.set('desc');
    void this.load(1);
  }

  setSearch(term: string): void {
    if (this._search() === term) return;
    this._search.set(term);
    void this.load(1);
  }

  setStatus(status: string): void {
    if (this._status() === status) return;
    this._status.set(status);
    void this.load(1);
  }

  setMethod(method: string): void {
    if (this._method() === method) return;
    this._method.set(method);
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

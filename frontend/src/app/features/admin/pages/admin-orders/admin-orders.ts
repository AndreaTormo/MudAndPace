import { ChangeDetectionStrategy, Component, OnInit, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import Swal from 'sweetalert2';
import { AdminTab, Payment } from '../../../../core/models/order.model';
import { AdminOrdersStore } from '../../../../core/stores/admin-orders.store';
import { EmptyState } from '../../../../shared/components/empty-state/empty-state';
import { ErrorState } from '../../../../shared/components/error-state/error-state';
import { Pagination } from '../../../../shared/components/pagination/pagination';
import { SkeletonLoader } from '../../../../shared/components/skeleton-loader/skeleton-loader';

@Component({
  selector: 'app-admin-orders',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, SkeletonLoader, EmptyState, ErrorState, Pagination],
  template: `
    <div class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div class="mb-8">
        <nav class="mb-4 flex flex-wrap items-center gap-2 text-sm text-gray-500">
          <a routerLink="/events" class="hover:text-gray-800 hover:underline">Eventos</a>
          <span>/</span>
          <span>Administración</span>
          <span>/</span>
          <span class="font-medium text-gray-800">Pedidos y reservas</span>
        </nav>
        <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 class="text-2xl font-semibold text-gray-900">Pedidos y reservas</h1>
            <p class="mt-0.5 text-sm text-gray-500">
              Compras, tickets con dorsal, pagos y reservas generados desde el checkout.
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            @if (store.activeTab() === 'bookings') {
              <button
                type="button"
                class="button-secondary"
                [disabled]="store.expiring()"
                (click)="expireOverdue()"
              >
                {{ store.expiring() ? 'Expirando...' : 'Expirar reservas vencidas' }}
              </button>
            }
            <span class="badge bg-brand/10 text-brand">Administración</span>
          </div>
        </div>
      </div>

      <div class="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div class="glass-panel rounded-2xl p-4">
          <p class="text-xs font-medium uppercase tracking-wide text-gray-400">Total facturado</p>
          <p class="mt-1 text-2xl font-semibold text-gray-900">
            {{ formatMoney(store.summary().totalInvoiced) }}
          </p>
        </div>
        <div class="glass-panel rounded-2xl p-4">
          <p class="text-xs font-medium uppercase tracking-wide text-gray-400">Pedidos</p>
          <p class="mt-1 text-2xl font-semibold text-gray-900">{{ store.summary().orderCount }}</p>
        </div>
        <div class="glass-panel rounded-2xl p-4">
          <p class="text-xs font-medium uppercase tracking-wide text-gray-400">Tickets emitidos</p>
          <p class="mt-1 text-2xl font-semibold text-gray-900">{{ store.summary().ticketsIssued }}</p>
        </div>
        <div class="glass-panel rounded-2xl p-4">
          <p class="text-xs font-medium uppercase tracking-wide text-gray-400">Pagos pendientes</p>
          <p class="mt-1 text-2xl font-semibold text-gray-900">{{ store.summary().pendingPayments }}</p>
        </div>
      </div>

      <div class="mb-4 flex flex-wrap items-center gap-2">
        @for (tab of tabs; track tab.value) {
          <button type="button" [class]="tabClass(tab.value)" (click)="setTab(tab.value)">
            {{ tab.label }}
          </button>
        }
      </div>

      <div class="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <input
          type="search"
          [value]="store.search()"
          (input)="onSearch($event)"
          placeholder="Buscar por id, usuario o producto…"
          class="w-full rounded-lg border border-gray-300 bg-surface px-3 py-2 text-sm text-gray-700 placeholder:text-gray-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30 lg:w-80"
        />
        <div class="flex flex-wrap items-center gap-2">
          @for (option of statusOptions(); track option.value) {
            <button type="button" [class]="filterClass(option.value)" (click)="setStatus(option.value)">
              {{ option.label }}
            </button>
          }
          @if (store.activeTab() === 'payments') {
            <span class="mx-1 hidden h-5 w-px bg-gray-200 sm:block"></span>
            @for (option of methodOptions; track option.value) {
              <button type="button" [class]="methodFilterClass(option.value)" (click)="setMethod(option.value)">
                {{ option.label }}
              </button>
            }
          }
          <button
            type="button"
            class="rounded-lg border border-gray-300 bg-surface px-3 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50 sm:text-sm"
            (click)="toggleSort()"
          >
            Fecha {{ store.sort() === 'asc' ? '↑ antiguos' : '↓ recientes' }}
          </button>
        </div>
      </div>

      @if (store.loading()) {
        <app-skeleton-loader [count]="3" />
      } @else if (store.error()) {
        <app-error-state [message]="store.error()!" (retry)="load()" />
      } @else if (store.isEmpty()) {
        <app-empty-state [title]="emptyTitle()" [message]="emptyMessage()" />
      } @else {
        @if (store.activeTab() === 'orders') {
          <div class="overflow-hidden rounded-2xl border border-gray-200 bg-surface/80 shadow-sm backdrop-blur-sm">
            <div class="overflow-x-auto">
              <table class="w-full min-w-[720px] text-left text-sm">
                <thead class="border-b border-gray-200 text-xs uppercase tracking-wide text-gray-400">
                  <tr>
                    <th class="px-4 py-3 font-medium">Pedido</th>
                    <th class="px-4 py-3 font-medium">Usuario</th>
                    <th class="px-4 py-3 font-medium">Productos</th>
                    <th class="px-4 py-3 text-right font-medium">Importe</th>
                    <th class="px-4 py-3 font-medium">Fecha</th>
                    <th class="px-4 py-3 font-medium">Estado</th>
                    <th class="px-4 py-3 text-right font-medium">Acciones</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-gray-100">
                  @for (order of store.orders(); track order._id) {
                    <tr class="hover:bg-gray-50">
                      <td class="whitespace-nowrap px-4 py-3 font-medium text-gray-800">{{ order._id }}</td>
                      <td class="px-4 py-3">
                        <span class="block text-gray-800">{{ order.user.name }}</span>
                        <span class="block text-xs text-gray-500">{{ order.user.email }}</span>
                      </td>
                      <td class="px-4 py-3 text-gray-600">{{ order.products.join(', ') }}</td>
                      <td class="whitespace-nowrap px-4 py-3 text-right font-semibold text-brand">
                        {{ formatMoney(order.total, order.currency) }}
                      </td>
                      <td class="whitespace-nowrap px-4 py-3 text-gray-500">{{ formatDate(order.createdAt) }}</td>
                      <td class="px-4 py-3">
                        <span [class]="statusClass(order.status)">{{ statusLabel(order.status) }}</span>
                      </td>
                      <td class="whitespace-nowrap px-4 py-3 text-right">
                        @if (order.status === 'pending') {
                          <button
                            type="button"
                            class="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 disabled:opacity-50"
                            [disabled]="store.cancellingOrderId() === order._id"
                            (click)="cancelPendingOrder(order._id)"
                          >
                            {{ store.cancellingOrderId() === order._id ? 'Cancelando...' : 'Cancelar' }}
                          </button>
                        } @else {
                          <span class="text-xs text-gray-400">—</span>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        } @else if (store.activeTab() === 'tickets') {
          <div class="overflow-hidden rounded-2xl border border-gray-200 bg-surface/80 shadow-sm backdrop-blur-sm">
            <div class="overflow-x-auto">
              <table class="w-full min-w-[920px] text-left text-sm">
                <thead class="border-b border-gray-200 text-xs uppercase tracking-wide text-gray-400">
                  <tr>
                    <th class="px-4 py-3 font-medium">Dorsal</th>
                    <th class="px-4 py-3 font-medium">Ticket</th>
                    <th class="px-4 py-3 font-medium">Participante</th>
                    <th class="px-4 py-3 font-medium">Comprador</th>
                    <th class="px-4 py-3 font-medium">Evento / producto</th>
                    <th class="px-4 py-3 font-medium">Fecha</th>
                    <th class="px-4 py-3 font-medium">Estado</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-gray-100">
                  @for (ticket of store.tickets(); track ticket._id) {
                    <tr class="hover:bg-gray-50">
                      <td class="whitespace-nowrap px-4 py-3 font-semibold text-brand">
                        {{ ticket.bibNumber ?? '—' }}
                      </td>
                      <td class="whitespace-nowrap px-4 py-3 font-mono text-xs font-medium text-gray-800">
                        {{ ticket.code }}
                      </td>
                      <td class="px-4 py-3">
                        @if (ticket.participant) {
                          <span class="block text-gray-800">
                            {{ ticket.participant.firstName }} {{ ticket.participant.lastName }}
                          </span>
                          <span class="block text-xs text-gray-500">{{ ticket.participant.documentId }}</span>
                        } @else {
                          <span class="text-gray-400">Sin datos</span>
                        }
                      </td>
                      <td class="px-4 py-3">
                        <span class="block text-gray-800">{{ ticket.user.name }}</span>
                        <span class="block text-xs text-gray-500">{{ ticket.user.email }}</span>
                      </td>
                      <td class="px-4 py-3 text-gray-600">{{ ticket.product }}</td>
                      <td class="whitespace-nowrap px-4 py-3 text-gray-500">{{ formatDate(ticket.createdAt) }}</td>
                      <td class="px-4 py-3">
                        <span [class]="statusClass(ticket.status)">{{ statusLabel(ticket.status) }}</span>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        } @else if (store.activeTab() === 'payments') {
          <div class="overflow-hidden rounded-2xl border border-gray-200 bg-surface/80 shadow-sm backdrop-blur-sm">
            <div class="overflow-x-auto">
              <table class="w-full min-w-[700px] text-left text-sm">
                <thead class="border-b border-gray-200 text-xs uppercase tracking-wide text-gray-400">
                  <tr>
                    <th class="px-4 py-3 font-medium">Pago</th>
                    <th class="px-4 py-3 font-medium">Pedido</th>
                    <th class="px-4 py-3 font-medium">Método</th>
                    <th class="px-4 py-3 text-right font-medium">Importe</th>
                    <th class="px-4 py-3 font-medium">Fecha</th>
                    <th class="px-4 py-3 font-medium">Estado</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-gray-100">
                  @for (payment of store.payments(); track payment._id) {
                    <tr class="hover:bg-gray-50">
                      <td class="whitespace-nowrap px-4 py-3 font-medium text-gray-800">{{ payment._id }}</td>
                      <td class="whitespace-nowrap px-4 py-3 text-gray-600">{{ payment.orderId }}</td>
                      <td class="px-4 py-3">
                        <span [class]="paymentMethodClass(payment)">{{ paymentMethodLabel(payment) }}</span>
                      </td>
                      <td class="whitespace-nowrap px-4 py-3 text-right font-semibold text-brand">
                        {{ formatMoney(payment.amount, payment.currency) }}
                      </td>
                      <td class="whitespace-nowrap px-4 py-3 text-gray-500">{{ formatDate(payment.createdAt) }}</td>
                      <td class="px-4 py-3">
                        <span [class]="statusClass(payment.status)">{{ statusLabel(payment.status) }}</span>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        } @else {
          <div class="overflow-hidden rounded-2xl border border-gray-200 bg-surface/80 shadow-sm backdrop-blur-sm">
            <div class="overflow-x-auto">
              <table class="w-full min-w-[980px] text-left text-sm">
                <thead class="border-b border-gray-200 text-xs uppercase tracking-wide text-gray-400">
                  <tr>
                    <th class="px-4 py-3 font-medium">Dorsal</th>
                    <th class="px-4 py-3 font-medium">Código</th>
                    <th class="px-4 py-3 font-medium">Participante</th>
                    <th class="px-4 py-3 font-medium">Comprador</th>
                    <th class="px-4 py-3 font-medium">Experiencia</th>
                    <th class="px-4 py-3 text-right font-medium">Importe</th>
                    <th class="px-4 py-3 font-medium">Expira</th>
                    <th class="px-4 py-3 font-medium">Estado</th>
                    <th class="px-4 py-3 text-right font-medium">Acciones</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-gray-100">
                  @for (booking of store.bookings(); track booking.id) {
                    <tr class="hover:bg-gray-50">
                      <td class="whitespace-nowrap px-4 py-3 font-semibold text-brand">
                        {{ booking.bibNumber ?? '—' }}
                      </td>
                      <td class="whitespace-nowrap px-4 py-3 font-mono text-xs font-medium text-gray-800">
                        {{ booking.code }}
                      </td>
                      <td class="px-4 py-3">
                        @if (booking.participant) {
                          <span class="block text-gray-800">
                            {{ booking.participant.firstName }} {{ booking.participant.lastName }}
                          </span>
                          <span class="block text-xs text-gray-500">
                            {{ booking.participant.documentId }}
                            @if (booking.participant.email) {
                              · {{ booking.participant.email }}
                            }
                          </span>
                        } @else {
                          <span class="text-gray-400">Sin datos</span>
                        }
                      </td>
                      <td class="px-4 py-3">
                        <span class="block text-gray-800">{{ booking.user.name || 'Usuario' }}</span>
                        <span class="block text-xs text-gray-500">{{ booking.user.email || '—' }}</span>
                      </td>
                      <td class="px-4 py-3">
                        <span class="block font-medium text-gray-800">
                          {{ booking.event?.name || 'Experiencia' }}
                          @if (booking.variantName) {
                            · {{ booking.variantName }}
                          }
                        </span>
                        @if (booking.departure; as departure) {
                          <span class="block text-xs text-gray-500">
                            {{ formatDate(departure.startDatetime) }}
                          </span>
                        }
                      </td>
                      <td class="whitespace-nowrap px-4 py-3 text-right font-semibold text-brand">
                        {{ formatMoney(booking.amount, booking.currency) }}
                      </td>
                      <td class="whitespace-nowrap px-4 py-3 text-xs text-gray-500">
                        @if (booking.expiresAt) {
                          {{ formatDate(booking.expiresAt) }}
                        } @else {
                          —
                        }
                      </td>
                      <td class="px-4 py-3">
                        <span [class]="statusClass(booking.status)">{{ statusLabel(booking.status) }}</span>
                      </td>
                      <td class="whitespace-nowrap px-4 py-3 text-right">
                        @if (booking.status === 'pending_payment' && booking.orderId) {
                          <button
                            type="button"
                            class="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 disabled:opacity-50"
                            [disabled]="store.cancellingOrderId() === booking.orderId"
                            (click)="cancelPendingOrder(booking.orderId)"
                          >
                            {{ store.cancellingOrderId() === booking.orderId ? 'Cancelando...' : 'Cancelar' }}
                          </button>
                        } @else {
                          <span class="text-xs text-gray-400">—</span>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }

        <div class="mt-6">
          <app-pagination
            [pagination]="store.pagination()"
            [label]="paginationLabel()"
            (pageChange)="store.setPage($event)"
          />
        </div>
      }
    </div>
  `
})
export class AdminOrdersPage implements OnInit {
  protected readonly store = inject(AdminOrdersStore);

  protected readonly tabs: { value: AdminTab; label: string }[] = [
    { value: 'orders', label: 'Pedidos' },
    { value: 'tickets', label: 'Tickets / dorsales' },
    { value: 'payments', label: 'Pagos' },
    { value: 'bookings', label: 'Reservas' }
  ];

  protected readonly methodOptions: { value: string; label: string }[] = [
    { value: '', label: 'Todos' },
    { value: 'stripe', label: 'Stripe' },
    { value: 'paypal', label: 'PayPal' },
    { value: 'google_pay', label: 'Google Pay' },
    { value: 'simulated', label: 'Simulado' }
  ];

  protected readonly statusOptions = computed<{ value: string; label: string }[]>(() => {
    switch (this.store.activeTab()) {
      case 'orders':
        return [
          { value: '', label: 'Todos' },
          { value: 'paid', label: 'Pagado' },
          { value: 'pending', label: 'Pendiente' },
          { value: 'cancelled', label: 'Cancelado' },
          { value: 'failed', label: 'Fallido' }
        ];
      case 'tickets':
        return [
          { value: '', label: 'Todos' },
          { value: 'pending_payment', label: 'Pendiente' },
          { value: 'confirmed', label: 'Confirmado' },
          { value: 'expired', label: 'Expirado' },
          { value: 'cancelled', label: 'Anulado' }
        ];
      case 'bookings':
        return [
          { value: '', label: 'Todas' },
          { value: 'pending_payment', label: 'Pendiente de pago' },
          { value: 'confirmed', label: 'Confirmada' },
          { value: 'expired', label: 'Expirada' },
          { value: 'cancelled', label: 'Cancelada' }
        ];
      default:
        return [
          { value: '', label: 'Todos' },
          { value: 'paid', label: 'Pagado' },
          { value: 'pending', label: 'Pendiente' },
          { value: 'failed', label: 'Fallido' },
          { value: 'cancelled', label: 'Cancelado' }
        ];
    }
  });

  protected readonly paginationLabel = computed(() => {
    switch (this.store.activeTab()) {
      case 'orders':
        return 'pedidos';
      case 'tickets':
        return 'tickets';
      case 'bookings':
        return 'reservas';
      default:
        return 'pagos';
    }
  });

  ngOnInit(): void {
    void this.store.loadSummary();
    void this.store.load();
  }

  protected load(): void {
    void this.store.load();
  }

  protected async cancelPendingOrder(orderId: string): Promise<void> {
    const result = await Swal.fire({
      title: '¿Cancelar reserva pendiente?',
      text: 'Se cancelará el pedido y se liberarán las plazas reservadas de inmediato.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: 'rgb(var(--line))',
      confirmButtonText: 'Sí, cancelar',
      cancelButtonText: 'Volver'
    });
    if (!result.isConfirmed) return;
    await this.store.cancelOrder(orderId);
  }

  protected setTab(tab: AdminTab): void {
    this.store.setTab(tab);
  }

  protected onSearch(event: Event): void {
    this.store.setSearch((event.target as HTMLInputElement).value);
  }

  protected setStatus(status: string): void {
    this.store.setStatus(status);
  }

  protected setMethod(method: string): void {
    this.store.setMethod(method);
  }

  protected toggleSort(): void {
    this.store.toggleSort();
  }

  protected tabClass(tab: AdminTab): string {
    const base = 'rounded-lg border px-4 py-2 text-sm font-medium transition-colors';
    if (this.store.activeTab() === tab) {
      return `${base} border-brand bg-brand text-white hover:bg-brand/90 dark:text-night`;
    }
    return `${base} border-gray-300 bg-surface text-gray-700 hover:bg-gray-50`;
  }

  protected filterClass(value: string): string {
    const base = 'rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm';
    if (this.store.status() === value) {
      return `${base} border-brand bg-brand text-white hover:bg-brand/90 dark:text-night`;
    }
    return `${base} border-gray-300 bg-surface text-gray-700 hover:bg-gray-50`;
  }

  protected methodFilterClass(value: string): string {
    const base = 'rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm';
    if (this.store.method() === value) {
      return `${base} border-brand bg-brand text-white hover:bg-brand/90 dark:text-night`;
    }
    return `${base} border-gray-300 bg-surface text-gray-700 hover:bg-gray-50`;
  }

  protected paymentMethodLabel(payment: Payment): string {
    const method = payment.provider ?? payment.method;
    const labels: Record<string, string> = {
      stripe: 'Stripe (tarjeta)',
      paypal: 'PayPal',
      google_pay: 'Google Pay',
      simulated: 'Simulado'
    };
    return labels[method] ?? method;
  }

  protected paymentMethodClass(payment: Payment): string {
    const method = payment.provider ?? payment.method;
    switch (method) {
      case 'stripe':
        return 'badge bg-indigo-100 text-indigo-800';
      case 'paypal':
        return 'badge bg-sky-100 text-sky-800';
      case 'google_pay':
        return 'badge bg-emerald-100 text-emerald-800';
      default:
        return 'badge badge-inactive';
    }
  }

  protected async expireOverdue(): Promise<void> {
    await this.store.expireOverdue();
  }

  protected emptyTitle(): string {
    switch (this.store.activeTab()) {
      case 'orders':
        return 'No hay pedidos';
      case 'tickets':
        return 'No hay tickets';
      case 'payments':
        return 'No hay pagos';
      default:
        return 'No hay reservas';
    }
  }

  protected emptyMessage(): string {
    if (this.store.status() || this.store.method() || this.store.search().trim()) {
      return 'No hay resultados para los filtros aplicados. Prueba a cambiarlos.';
    }
    return 'Los datos aparecerán aquí cuando se generen pedidos desde el checkout.';
  }

  protected statusLabel(status: string): string {
    if (status === 'cancelled') {
      return this.store.activeTab() === 'tickets' ? 'Anulado' : 'Cancelado';
    }
    const labels: Record<string, string> = {
      paid: 'Pagado',
      pending: 'Pendiente',
      pending_payment: 'Pendiente de pago',
      confirmed: 'Confirmado',
      expired: 'Expirado',
      failed: 'Fallido'
    };
    return labels[status] ?? status;
  }

  protected statusClass(status: string): string {
    switch (status) {
      case 'paid':
      case 'confirmed':
        return 'badge badge-active';
      case 'pending':
      case 'pending_payment':
        return 'badge badge-draft';
      case 'failed':
      case 'expired':
        return 'badge bg-red-100 text-red-800';
      default:
        return 'badge badge-inactive';
    }
  }

  protected formatDate(value: string): string {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return '—';
    }
    return date.toLocaleDateString('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  }

  protected formatMoney(amount: number, currency = 'EUR'): string {
    return new Intl.NumberFormat('es-ES', {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    }).format(amount);
  }
}

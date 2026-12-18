import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import Swal from 'sweetalert2';
import {
  DEPARTURE_STATUS_LABELS,
  Departure,
  DepartureFilters,
  DepartureStatus
} from '../../../../core/models/departure.model';
import { Event } from '../../../../core/models/event.model';
import { PaginationMeta } from '../../../../core/models/pagination.model';
import { DepartureService } from '../../../../core/services/departure.service';
import { EventService } from '../../../../core/services/event.service';
import { DeparturesStore } from '../../../../core/stores/departures.store';
import { EmptyState } from '../../../../shared/components/empty-state/empty-state';
import { ErrorState } from '../../../../shared/components/error-state/error-state';
import { Pagination } from '../../../../shared/components/pagination/pagination';
import { SkeletonLoader } from '../../../../shared/components/skeleton-loader/skeleton-loader';
import { DepartureSectionTabs } from '../../components/departure-section-tabs/departure-section-tabs';
import { formatDate, formatPrice, formatTime } from '../../../../shared/utils/format.util';
import { isHttpError, showUnexpectedError } from '../../../../shared/utils/error.util';

const PAGE_SIZE = 10;

@Component({
  selector: 'app-departure-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    ReactiveFormsModule,
    DepartureSectionTabs,
    SkeletonLoader,
    EmptyState,
    ErrorState,
    Pagination
  ],
  template: `
    <div class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div class="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <nav class="mb-3 flex items-center gap-2 text-sm text-gray-500">
            <a routerLink="/events" class="hover:text-gray-800 hover:underline">Eventos</a>
            <span>/</span>
            <span class="font-medium text-gray-800">Salidas</span>
          </nav>
          <h1 class="text-2xl font-semibold text-gray-900">Salidas</h1>
          <p class="mt-0.5 text-sm text-gray-500">
            {{ store.count() }} salidas registradas.
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <a routerLink="/departures/trash" class="button-secondary whitespace-nowrap">
            Papelera
          </a>
          <a routerLink="/departures/create" class="button-primary whitespace-nowrap">
            + Nueva salida
          </a>
        </div>
      </div>

      <app-departure-section-tabs />

      <form
        [formGroup]="filters"
        class="mb-6 grid gap-3 rounded-2xl border border-gray-200 bg-surface/80 p-4 shadow-sm backdrop-blur-sm sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
      >
        <div>
          <label class="form-label" for="filter-event">Evento</label>
          <select
            id="filter-event"
            class="form-input"
            formControlName="eventId"
            (change)="load()"
          >
            <option value="">Todos los eventos</option>
            @for (event of events(); track event._id) {
              <option [value]="event._id">{{ event.name }}</option>
            }
          </select>
        </div>
        <div>
          <label class="form-label" for="filter-status">Estado</label>
          <select
            id="filter-status"
            class="form-input"
            formControlName="status"
            (change)="load()"
          >
            <option value="">Todos</option>
            @for (status of statuses; track status) {
              <option [value]="status">{{ statusLabels[status] }}</option>
            }
          </select>
        </div>
        <div>
          <label class="form-label" for="filter-active">Actividad</label>
          <select
            id="filter-active"
            class="form-input"
            formControlName="isActive"
            (change)="load()"
          >
            <option value="">Todas</option>
            <option value="true">Activas</option>
            <option value="false">Inactivas</option>
          </select>
        </div>
        <div>
          <label class="form-label" for="filter-from">Desde</label>
          <input
            id="filter-from"
            type="date"
            class="form-input"
            formControlName="fromDate"
            (change)="load()"
          />
        </div>
        <div>
          <label class="form-label" for="filter-to">Hasta</label>
          <input
            id="filter-to"
            type="date"
            class="form-input"
            formControlName="toDate"
            (change)="load()"
          />
        </div>
        <div class="flex items-end">
          <button type="button" class="button-secondary w-full" (click)="clearFilters()">
            Limpiar filtros
          </button>
        </div>
      </form>

      @if (store.loading()) {
        <app-skeleton-loader [count]="6" />
      } @else if (store.error()) {
        <app-error-state [message]="store.error()!" (retry)="load()" />
      } @else if (store.isEmpty()) {
        <app-empty-state
          title="No hay salidas"
          message="Crea una salida para un evento o ajusta los filtros."
        >
          <a routerLink="/departures/create" class="button-primary">Crear la primera salida</a>
        </app-empty-state>
      } @else {
        <div class="divide-y divide-gray-200 overflow-hidden rounded-2xl border border-gray-200 bg-surface/80 shadow-sm backdrop-blur-sm">
          @for (departure of visibleDepartures(); track departure._id) {
            <div class="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:gap-4">
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-2">
                  <p class="line-clamp-1 font-semibold text-gray-900">
                    {{ departure.event?.name ?? 'Evento sin datos' }}
                  </p>
                  <span [class]="statusBadgeClass(departure.status)">
                    {{ statusLabels[departure.status] }}
                  </span>
                  <span [class]="departure.isActive ? 'badge badge-active' : 'badge badge-inactive'">
                    {{ departure.isActive ? 'Activa' : 'Inactiva' }}
                  </span>
                </div>
                <p class="mt-1 text-sm text-gray-500">
                  {{ formatDate(departure.startDatetime) }} ·
                  {{ formatTime(departure.startDatetime) }} -
                  {{ formatTime(departure.endDatetime) }}
                </p>
                <div class="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-gray-500">
                  <span>
                    <strong class="font-semibold text-gray-800">
                      {{ departure.bookedParticipants }}/{{ departure.capacity }}
                    </strong>
                    inscritos
                  </span>
                  <span>
                    <strong class="font-semibold text-gray-800">
                      {{ departure.spotsLeft }}
                    </strong>
                    plazas libres
                  </span>
                  <span>
                    <strong class="font-semibold text-gray-800">
                      {{ departure.reservedParticipants ?? 0 }}
                    </strong>
                    reservas en curso
                  </span>
                  <span>
                    <strong class="font-semibold text-gray-800">
                      {{ formatPrice(departure.price) }}
                    </strong>
                  </span>
                </div>
              </div>

              <div class="flex flex-wrap items-center gap-2 lg:justify-end">
                <button
                  type="button"
                  class="state-pill"
                  [class.state-pill-active]="departure.isActive"
                  [class.state-pill-inactive]="!departure.isActive"
                  [disabled]="isPending(departure._id)"
                  (click)="onToggleActive(departure)"
                >
                  {{ departure.isActive ? 'Desactivar' : 'Activar' }}
                </button>
                <button
                  type="button"
                  class="icon-button"
                  title="Editar"
                  [attr.aria-label]="'Editar salida ' + departure.slug"
                  (click)="onEdit(departure)"
                >
                  <svg
                    class="h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z" />
                  </svg>
                </button>
                <button
                  type="button"
                  class="icon-button icon-button-danger"
                  title="Eliminar"
                  [attr.aria-label]="'Eliminar salida ' + departure.slug"
                  [disabled]="isPending(departure._id)"
                  (click)="onDelete(departure)"
                >
                  <svg
                    class="h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M3 6h18" />
                    <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                    <path d="M10 11v6M14 11v6" />
                  </svg>
                </button>
              </div>
            </div>
          }
        </div>

        <div class="mt-6">
          <app-pagination
            [pagination]="pagination()"
            label="salidas"
            (pageChange)="setPage($event)"
          />
        </div>
      }
    </div>
  `
})
export class DepartureList implements OnInit {
  protected readonly store = inject(DeparturesStore);
  private readonly service = inject(DepartureService);
  private readonly eventService = inject(EventService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);

  protected readonly events = signal<Event[]>([]);
  protected readonly statuses: DepartureStatus[] = [
    'scheduled',
    'full',
    'cancelled',
    'completed'
  ];
  protected readonly statusLabels = DEPARTURE_STATUS_LABELS;
  protected readonly formatDate = formatDate;
  protected readonly formatTime = formatTime;
  protected readonly formatPrice = formatPrice;
  private readonly pending = signal<ReadonlySet<string>>(new Set());
  private readonly page = signal(1);

  protected readonly pagination = computed<PaginationMeta>(() => {
    const total = this.store.departures().length;
    const totalPages = Math.ceil(total / PAGE_SIZE);
    return {
      total,
      page: Math.min(this.page(), Math.max(1, totalPages)),
      limit: PAGE_SIZE,
      totalPages
    };
  });

  protected readonly visibleDepartures = computed(() => {
    const { page, limit } = this.pagination();
    const start = (page - 1) * limit;
    return this.store.departures().slice(start, start + limit);
  });

  protected readonly filters = this.fb.nonNullable.group({
    eventId: [''],
    status: [''],
    isActive: [''],
    fromDate: [''],
    toDate: ['']
  });

  ngOnInit(): void {
    void this.loadEvents();
    void this.load();
  }

  private async loadEvents(): Promise<void> {
    try {
      this.events.set(await firstValueFrom(this.eventService.list({ pageSize: 100 })));
    } catch (error) {
      this.events.set([]);
      if (!isHttpError(error)) {
        showUnexpectedError(error);
      }
    }
  }

  protected async load(): Promise<void> {
    this.store.setLoading(true);
    this.store.setError(null);

    const value = this.filters.getRawValue();
    const filters: DepartureFilters = {
      eventId: value.eventId || undefined,
      status: (value.status || undefined) as DepartureStatus | undefined,
      isActive:
        value.isActive === '' ? undefined : value.isActive === 'true',
      fromDate: value.fromDate || undefined,
      toDate: value.toDate || undefined
    };

    try {
      this.store.setDepartures(await firstValueFrom(this.service.list(filters)));
      this.page.set(1);
    } catch (error) {
      this.store.setError('No se han podido cargar las salidas. Inténtalo de nuevo.');
      if (!isHttpError(error)) {
        showUnexpectedError(error);
      }
    } finally {
      this.store.setLoading(false);
    }
  }

  protected clearFilters(): void {
    this.filters.reset({
      eventId: '',
      status: '',
      isActive: '',
      fromDate: '',
      toDate: ''
    });
    void this.load();
  }

  protected setPage(page: number): void {
    const { totalPages } = this.pagination();
    this.page.set(Math.max(1, Math.min(page, Math.max(1, totalPages))));
  }

  protected onEdit(departure: Departure): void {
    void this.router.navigate(['/departures', departure._id, 'edit']);
  }

  protected isPending(id: string): boolean {
    return this.pending().has(id);
  }

  protected statusBadgeClass(status: DepartureStatus): string {
    const base = 'badge';
    if (status === 'scheduled') return `${base} badge-published`;
    if (status === 'full') return `${base} badge-admin`;
    if (status === 'cancelled') return `${base} badge-blocked`;
    return `${base} badge-inactive`;
  }

  protected async onToggleActive(departure: Departure): Promise<void> {
    await this.withPending(departure._id, async () => {
      try {
        const updated = await firstValueFrom(
          this.service.setActivation(departure._id, !departure.isActive)
        );
        this.store.patchDeparture(updated);
        Swal.fire({
          icon: 'success',
          title: updated.isActive ? 'Salida activada' : 'Salida desactivada',
          timer: 1600,
          showConfirmButton: false
        });
      } catch (error) {
        if (!isHttpError(error)) {
          showUnexpectedError(error);
        }
      }
    });
  }

  protected async onDelete(departure: Departure): Promise<void> {
    const result = await Swal.fire({
      title: '¿Eliminar salida?',
      text: 'La salida pasará a la papelera y podrás recuperarla después.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#A3B18A',
      cancelButtonColor: 'rgb(var(--line))',
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar'
    });

    if (!result.isConfirmed) {
      return;
    }

    await this.withPending(departure._id, async () => {
      try {
        await firstValueFrom(this.service.remove(departure._id));
        this.store.removeDeparture(departure._id);
        Swal.fire({
          icon: 'success',
          title: 'Salida eliminada',
          text: 'La salida se ha movido a la papelera.',
          timer: 1800,
          showConfirmButton: false
        });
      } catch (error) {
        if (!isHttpError(error)) {
          showUnexpectedError(error);
        }
      }
    });
  }

  private async withPending(id: string, action: () => Promise<void>): Promise<void> {
    if (this.pending().has(id)) {
      return;
    }
    this.pending.update((set) => new Set(set).add(id));
    try {
      await action();
    } finally {
      this.pending.update((set) => {
        const next = new Set(set);
        next.delete(id);
        return next;
      });
    }
  }
}

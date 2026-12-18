import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import Swal from 'sweetalert2';
import { Departure } from '../../../../core/models/departure.model';
import { DepartureService } from '../../../../core/services/departure.service';
import { DeparturesStore } from '../../../../core/stores/departures.store';
import { EmptyState } from '../../../../shared/components/empty-state/empty-state';
import { ErrorState } from '../../../../shared/components/error-state/error-state';
import { SkeletonLoader } from '../../../../shared/components/skeleton-loader/skeleton-loader';
import { formatDate, formatTime } from '../../../../shared/utils/format.util';
import { isHttpError, showUnexpectedError } from '../../../../shared/utils/error.util';

@Component({
  selector: 'app-departure-trash',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, SkeletonLoader, EmptyState, ErrorState],
  template: `
    <div class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <nav class="mb-6 flex items-center gap-2 text-sm text-gray-500">
        <a routerLink="/departures" class="hover:text-gray-800 hover:underline">Salidas</a>
        <span>/</span>
        <span class="font-medium text-gray-800">Papelera</span>
      </nav>

      <div class="mb-6">
        <h1 class="text-2xl font-semibold text-gray-900">Papelera de salidas</h1>
        <p class="mt-0.5 text-sm text-gray-500">
          Salidas eliminadas que puedes restaurar o borrar definitivamente.
        </p>
      </div>

      @if (store.deletedLoading()) {
        <app-skeleton-loader [count]="5" />
      } @else if (store.deletedError()) {
        <app-error-state [message]="store.deletedError()!" (retry)="load()" />
      } @else if (isEmpty()) {
        <app-empty-state
          title="La papelera está vacía"
          message="Cuando elimines una salida aparecerá aquí para que puedas recuperarla."
        >
          <a routerLink="/departures" class="button-primary">Volver a las salidas</a>
        </app-empty-state>
      } @else {
        <div class="divide-y divide-gray-200 overflow-hidden rounded-2xl border border-gray-200 bg-surface/80 shadow-sm backdrop-blur-sm">
          @for (departure of store.deletedDepartures(); track departure._id) {
            <div class="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-4">
              <div class="min-w-0 flex-1">
                <p class="line-clamp-1 font-semibold text-gray-900">
                  {{ departure.event?.name ?? 'Evento sin datos' }}
                </p>
                <p class="text-sm text-gray-500">
                  {{ formatDate(departure.startDatetime) }} ·
                  {{ formatTime(departure.startDatetime) }} -
                  {{ formatTime(departure.endDatetime) }}
                </p>
                <p class="mt-1 text-xs text-gray-400">
                  Eliminada el {{ formatDate(departure.deleted_at ?? undefined) }}
                </p>
              </div>
              <div class="flex flex-wrap items-center gap-2 sm:justify-end">
                <button
                  type="button"
                  class="button-success"
                  [disabled]="isPending(departure._id)"
                  (click)="onRestore(departure)"
                >
                  Restaurar
                </button>
                <button
                  type="button"
                  class="button-danger"
                  [disabled]="isPending(departure._id)"
                  (click)="onHardDelete(departure)"
                >
                  Eliminar definitivamente
                </button>
              </div>
            </div>
          }
        </div>
      }
    </div>
  `
})
export class DepartureTrash implements OnInit {
  protected readonly store = inject(DeparturesStore);
  private readonly service = inject(DepartureService);

  protected readonly formatDate = formatDate;
  protected readonly formatTime = formatTime;
  private readonly pending = signal<ReadonlySet<string>>(new Set());

  ngOnInit(): void {
    void this.load();
  }

  protected isEmpty(): boolean {
    return (
      !this.store.deletedLoading() &&
      !this.store.deletedError() &&
      this.store.deletedDepartures().length === 0
    );
  }

  protected async load(): Promise<void> {
    this.store.setDeletedLoading(true);
    this.store.setDeletedError(null);

    try {
      this.store.setDeletedDepartures(await firstValueFrom(this.service.listDeleted()));
    } catch (error) {
      this.store.setDeletedError(
        'No se han podido cargar las salidas eliminadas. Inténtalo de nuevo.'
      );
      if (!isHttpError(error)) {
        showUnexpectedError(error);
      }
    } finally {
      this.store.setDeletedLoading(false);
    }
  }

  protected isPending(id: string): boolean {
    return this.pending().has(id);
  }

  protected async onRestore(departure: Departure): Promise<void> {
    const result = await Swal.fire({
      title: '¿Recuperar salida?',
      text: 'La salida volverá al listado como inactiva.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#A3B18A',
      cancelButtonColor: 'rgb(var(--line))',
      confirmButtonText: 'Sí, recuperar',
      cancelButtonText: 'Cancelar'
    });

    if (!result.isConfirmed) {
      return;
    }

    await this.withPending(departure._id, async () => {
      try {
        const restored = await firstValueFrom(this.service.restore(departure._id));
        this.store.removeDeletedDeparture(departure._id);
        this.store.upsertDeparture(restored);
        Swal.fire({
          icon: 'success',
          title: 'Salida recuperada',
          text: 'La salida vuelve al listado como inactiva.',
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

  protected async onHardDelete(departure: Departure): Promise<void> {
    const result = await Swal.fire({
      title: '¿Eliminar definitivamente?',
      text: 'Esta acción borrará la salida para siempre y no podrá recuperarse.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#A3B18A',
      cancelButtonColor: 'rgb(var(--line))',
      confirmButtonText: 'Sí, eliminar definitivamente',
      cancelButtonText: 'Cancelar'
    });

    if (!result.isConfirmed) {
      return;
    }

    await this.withPending(departure._id, async () => {
      try {
        await firstValueFrom(this.service.hardDelete(departure._id));
        this.store.removeDeletedDeparture(departure._id);
        Swal.fire({
          icon: 'success',
          title: 'Salida eliminada',
          text: 'La salida se ha borrado definitivamente.',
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

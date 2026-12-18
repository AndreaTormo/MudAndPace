import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import Swal from 'sweetalert2';
import { Departure, DepartureFormValue } from '../../../../core/models/departure.model';
import { Event } from '../../../../core/models/event.model';
import { DepartureService } from '../../../../core/services/departure.service';
import { EventService } from '../../../../core/services/event.service';
import { DeparturesStore } from '../../../../core/stores/departures.store';
import { EmptyState } from '../../../../shared/components/empty-state/empty-state';
import { ErrorState } from '../../../../shared/components/error-state/error-state';
import { SkeletonLoader } from '../../../../shared/components/skeleton-loader/skeleton-loader';
import { isValidObjectId } from '../../../../shared/utils/object-id.util';
import { isHttpError, showUnexpectedError } from '../../../../shared/utils/error.util';
import { DepartureForm } from '../../components/departure-form/departure-form';
import { toDeparturePayload } from '../../utils/departure-payload.util';

@Component({
  selector: 'app-departure-edit',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, DepartureForm, SkeletonLoader, EmptyState, ErrorState],
  template: `
    <div class="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <nav class="mb-6 flex items-center gap-2 text-sm text-gray-500">
        <a routerLink="/departures" class="hover:text-gray-800 hover:underline">Salidas</a>
        <span>/</span>
        <span class="font-medium text-gray-800">Editar salida</span>
      </nav>

      @if (loading()) {
        <app-skeleton-loader [count]="2" />
      } @else if (loadError()) {
        <app-error-state [message]="loadError()!" (retry)="load()" />
      } @else if (notFound() || !departure()) {
        <app-empty-state
          title="Salida no encontrada"
          message="No existe ninguna salida con ese ID o ya no está disponible."
        >
          <a routerLink="/departures" class="button-primary">Volver a las salidas</a>
        </app-empty-state>
      } @else {
        <div class="mb-6">
          <h1 class="text-2xl font-semibold text-gray-900">Editar salida</h1>
          <p class="mt-0.5 text-sm text-gray-500">
            Modifica la fecha, las plazas o el precio de la salida.
          </p>
        </div>

        <app-departure-form
          [departure]="departure()"
          [events]="events()"
          [submitting]="submitting()"
          (formSubmit)="onUpdate($event)"
          (cancelled)="onCancel()"
        />
      }
    </div>
  `
})
export class DepartureEdit implements OnInit {
  private readonly activatedRoute = inject(ActivatedRoute);
  private readonly service = inject(DepartureService);
  private readonly eventService = inject(EventService);
  private readonly store = inject(DeparturesStore);
  private readonly router = inject(Router);

  protected readonly departure = signal<Departure | null>(null);
  protected readonly events = signal<Event[]>([]);
  protected readonly loading = signal(true);
  protected readonly notFound = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly submitting = signal(false);

  private currentId = '';

  ngOnInit(): void {
    this.activatedRoute.paramMap.subscribe((params) => {
      const id = params.get('id') ?? '';

      if (!isValidObjectId(id)) {
        this.currentId = '';
        this.notFound.set(true);
        this.loading.set(false);
        return;
      }

      this.currentId = id;
      void this.load();
    });

    void this.loadEvents();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.notFound.set(false);
    this.loadError.set(null);

    try {
      this.departure.set(await firstValueFrom(this.service.getById(this.currentId)));
    } catch (error) {
      if (isHttpError(error) && error.status === 404) {
        this.notFound.set(true);
      } else {
        this.loadError.set('No se ha podido cargar la salida. Inténtalo de nuevo.');
      }
      if (!isHttpError(error)) {
        showUnexpectedError(error);
      }
    } finally {
      this.loading.set(false);
    }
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

  protected async onUpdate(value: DepartureFormValue): Promise<void> {
    if (this.submitting()) {
      return;
    }

    this.submitting.set(true);

    try {
      const updated = await firstValueFrom(
        this.service.update(this.currentId, toDeparturePayload(value))
      );
      this.store.patchDeparture(updated);
      await this.router.navigate(['/departures']);
      Swal.fire({
        icon: 'success',
        title: 'Salida actualizada',
        text: 'Los cambios se han guardado correctamente.',
        timer: 1800,
        showConfirmButton: false
      });
    } catch (error) {
      if (!isHttpError(error)) {
        showUnexpectedError(error);
      }
    } finally {
      this.submitting.set(false);
    }
  }

  protected onCancel(): void {
    void this.router.navigate(['/departures']);
  }
}

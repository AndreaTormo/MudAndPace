import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import Swal from 'sweetalert2';
import { DepartureFormValue } from '../../../../core/models/departure.model';
import { Event } from '../../../../core/models/event.model';
import { DepartureService } from '../../../../core/services/departure.service';
import { EventService } from '../../../../core/services/event.service';
import { DeparturesStore } from '../../../../core/stores/departures.store';
import { ErrorState } from '../../../../shared/components/error-state/error-state';
import { SkeletonLoader } from '../../../../shared/components/skeleton-loader/skeleton-loader';
import { isHttpError, showUnexpectedError } from '../../../../shared/utils/error.util';
import { DepartureForm } from '../../components/departure-form/departure-form';
import { toDeparturePayload } from '../../utils/departure-payload.util';

@Component({
  selector: 'app-departure-create',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, DepartureForm, SkeletonLoader, ErrorState],
  template: `
    <div class="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <nav class="mb-6 flex items-center gap-2 text-sm text-gray-500">
        <a routerLink="/departures" class="hover:text-gray-800 hover:underline">Salidas</a>
        <span>/</span>
        <span class="font-medium text-gray-800">Nueva salida</span>
      </nav>

      <div class="mb-6">
        <h1 class="text-2xl font-semibold text-gray-900">Crear salida</h1>
        <p class="mt-0.5 text-sm text-gray-500">
          Define el evento, las fechas, las plazas y el precio.
        </p>
      </div>

      @if (loadingEvents()) {
        <app-skeleton-loader [count]="2" />
      } @else if (eventsError()) {
        <app-error-state [message]="eventsError()!" (retry)="loadEvents()" />
      } @else {
        <app-departure-form
          [events]="events()"
          [submitting]="submitting()"
          (formSubmit)="onCreate($event)"
          (cancelled)="onCancel()"
        />
      }
    </div>
  `
})
export class DepartureCreate implements OnInit {
  private readonly service = inject(DepartureService);
  private readonly eventService = inject(EventService);
  private readonly store = inject(DeparturesStore);
  private readonly router = inject(Router);

  protected readonly events = signal<Event[]>([]);
  protected readonly loadingEvents = signal(true);
  protected readonly eventsError = signal<string | null>(null);
  protected readonly submitting = signal(false);

  ngOnInit(): void {
    void this.loadEvents();
  }

  protected async loadEvents(): Promise<void> {
    this.loadingEvents.set(true);
    this.eventsError.set(null);

    try {
      this.events.set(await firstValueFrom(this.eventService.list({ pageSize: 100 })));
    } catch (error) {
      this.events.set([]);
      this.eventsError.set('No se han podido cargar los eventos.');
      if (!isHttpError(error)) {
        showUnexpectedError(error);
      }
    } finally {
      this.loadingEvents.set(false);
    }
  }

  protected async onCreate(value: DepartureFormValue): Promise<void> {
    if (this.submitting()) {
      return;
    }

    this.submitting.set(true);

    try {
      const created = await firstValueFrom(this.service.create(toDeparturePayload(value)));
      this.store.upsertDeparture(created);
      await this.router.navigate(['/departures']);
      Swal.fire({
        icon: 'success',
        title: 'Salida creada',
        text: 'La salida se ha guardado correctamente.',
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

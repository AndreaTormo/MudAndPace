import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal
} from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators
} from '@angular/forms';
import {
  DEPARTURE_STATUS_LABELS,
  Departure,
  DepartureFormValue,
  DepartureStatus
} from '../../../../core/models/departure.model';
import { Event } from '../../../../core/models/event.model';
import { toDateTimeInputValue } from '../../../../shared/utils/format.util';

function integerValidator(control: AbstractControl): ValidationErrors | null {
  const value = control.value;
  if (value === null || value === undefined || value === '') {
    return null;
  }
  return Number.isInteger(Number(value)) ? null : { integer: true };
}

@Component({
  selector: 'app-departure-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  template: `
    <form
      [formGroup]="form"
      (ngSubmit)="submit()"
      class="space-y-8 rounded-2xl border border-gray-200 bg-surface/80 p-6 backdrop-blur-sm"
    >
      <section class="space-y-4">
        <h2 class="text-base font-semibold text-gray-900">Evento y fecha</h2>
        <div class="grid gap-4 sm:grid-cols-2">
          <div class="sm:col-span-2">
            <label class="form-label" for="eventId">Evento *</label>
            <select
              id="eventId"
              class="form-input"
              formControlName="eventId"
              [attr.aria-invalid]="errorFor('eventId') ? true : null"
              [attr.aria-describedby]="errorFor('eventId') ? 'eventId-error' : null"
            >
              <option value="">Selecciona un evento…</option>
              @for (event of events(); track event._id) {
                <option [value]="event._id">{{ event.name }}</option>
              }
              @if (missingEvent(); as currentEvent) {
                <option [value]="currentEvent.eventId">{{ currentEvent.name }}</option>
              }
            </select>
            @if (errorFor('eventId'); as message) {
              <p id="eventId-error" class="form-error" role="alert">{{ message }}</p>
            }
          </div>

          <div>
            <label class="form-label" for="startDatetime">Inicio *</label>
            <input
              id="startDatetime"
              type="datetime-local"
              class="form-input"
              formControlName="startDatetime"
              [attr.aria-invalid]="errorFor('startDatetime') ? true : null"
              [attr.aria-describedby]="errorFor('startDatetime') ? 'startDatetime-error' : null"
            />
            @if (errorFor('startDatetime'); as message) {
              <p id="startDatetime-error" class="form-error" role="alert">{{ message }}</p>
            }
          </div>

          <div>
            <label class="form-label" for="endDatetime">Fin *</label>
            <input
              id="endDatetime"
              type="datetime-local"
              class="form-input"
              formControlName="endDatetime"
              [attr.aria-invalid]="errorFor('endDatetime') ? true : null"
              [attr.aria-describedby]="errorFor('endDatetime') ? 'endDatetime-error' : null"
            />
            @if (errorFor('endDatetime'); as message) {
              <p id="endDatetime-error" class="form-error" role="alert">{{ message }}</p>
            }
          </div>
        </div>
      </section>

      <section class="space-y-4">
        <h2 class="text-base font-semibold text-gray-900">Plazas y precio</h2>
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label class="form-label" for="capacity">Capacidad *</label>
            <input
              id="capacity"
              type="number"
              step="1"
              class="form-input"
              formControlName="capacity"
              [attr.aria-invalid]="errorFor('capacity') ? true : null"
              [attr.aria-describedby]="errorFor('capacity') ? 'capacity-error' : null"
            />
            @if (errorFor('capacity'); as message) {
              <p id="capacity-error" class="form-error" role="alert">{{ message }}</p>
            }
          </div>

          <div>
            <label class="form-label" for="price">Precio (€) *</label>
            <input
              id="price"
              type="number"
              step="0.01"
              class="form-input"
              formControlName="price"
              [attr.aria-invalid]="errorFor('price') ? true : null"
              [attr.aria-describedby]="errorFor('price') ? 'price-error' : null"
            />
            @if (errorFor('price'); as message) {
              <p id="price-error" class="form-error" role="alert">{{ message }}</p>
            }
          </div>

          <div>
            <label class="form-label" for="bookedParticipants">Inscritos *</label>
            <input
              id="bookedParticipants"
              type="number"
              step="1"
              class="form-input"
              formControlName="bookedParticipants"
              [attr.aria-invalid]="errorFor('bookedParticipants') ? true : null"
              [attr.aria-describedby]="
                errorFor('bookedParticipants') ? 'bookedParticipants-error' : null
              "
            />
            @if (errorFor('bookedParticipants'); as message) {
              <p id="bookedParticipants-error" class="form-error" role="alert">{{ message }}</p>
            }
          </div>

          <div>
            <label class="form-label" for="status">Estado</label>
            <select id="status" class="form-input" formControlName="status">
              @for (status of statuses; track status) {
                <option [value]="status">{{ statusLabels[status] }}</option>
              }
            </select>
          </div>

          <div class="flex items-end">
            <label class="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                formControlName="isActive"
                class="h-4 w-4 rounded border-gray-300"
              />
              Salida activa
            </label>
          </div>

          @if (reservedParticipants() > 0) {
            <div class="flex items-end">
              <p class="text-sm text-gray-500">
                Reservas en curso:
                <strong class="font-semibold text-gray-800">{{ reservedParticipants() }}</strong>
              </p>
            </div>
          }
        </div>

        @if (formError(); as message) {
          <p class="form-error" role="alert">{{ message }}</p>
        }
      </section>

      <div class="flex justify-end gap-3 border-t border-gray-100 pt-4">
        <button type="button" class="button-secondary" (click)="cancelled.emit()">
          Cancelar
        </button>
        <button
          type="submit"
          class="button-primary"
          [disabled]="form.invalid || submitting()"
        >
          {{ submitting() ? 'Guardando…' : departure() ? 'Guardar cambios' : 'Crear salida' }}
        </button>
      </div>
    </form>
  `
})
export class DepartureForm {
  private readonly fb = inject(FormBuilder);

  departure = input<Departure | null>(null);
  events = input<Event[]>([]);
  submitting = input(false);
  formSubmit = output<DepartureFormValue>();
  cancelled = output<void>();

  protected readonly statuses: DepartureStatus[] = [
    'scheduled',
    'full',
    'cancelled',
    'completed'
  ];
  protected readonly statusLabels = DEPARTURE_STATUS_LABELS;
  private readonly submitted = signal(false);

  protected readonly reservedParticipants = computed(
    () => this.departure()?.reservedParticipants ?? 0
  );

  protected readonly missingEvent = computed(() => {
    const current = this.departure();
    if (!current?.event || this.events().some((event) => event._id === current.eventId)) {
      return null;
    }
    return { eventId: current.eventId, name: current.event.name };
  });

  protected readonly form = this.fb.nonNullable.group(
    {
      eventId: ['', [Validators.required]],
      startDatetime: ['', [Validators.required]],
      endDatetime: ['', [Validators.required]],
      capacity: this.fb.control<number | null>(null, [
        Validators.required,
        Validators.min(1),
        integerValidator
      ]),
      price: this.fb.control<number | null>(null, [Validators.required, Validators.min(0)]),
      bookedParticipants: this.fb.control<number | null>(0, [
        Validators.required,
        Validators.min(0),
        integerValidator
      ]),
      status: this.fb.nonNullable.control<DepartureStatus>('scheduled'),
      isActive: [true]
    },
    {
      validators: [
        (control) => this.validateRange(control),
        (control) => this.validateCapacity(control)
      ]
    }
  );

  constructor() {
    effect(() => {
      const departure = this.departure();

      if (!departure) {
        this.form.reset({
          eventId: '',
          startDatetime: '',
          endDatetime: '',
          capacity: null,
          price: null,
          bookedParticipants: 0,
          status: 'scheduled',
          isActive: true
        });
        this.submitted.set(false);
        return;
      }

      this.form.reset({
        eventId: departure.eventId,
        startDatetime: toDateTimeInputValue(departure.startDatetime),
        endDatetime: toDateTimeInputValue(departure.endDatetime),
        capacity: departure.capacity,
        price: departure.price,
        bookedParticipants: departure.bookedParticipants,
        status: departure.status,
        isActive: departure.isActive
      });
      this.submitted.set(false);
    });
  }

  protected submit(): void {
    this.submitted.set(true);
    this.form.markAllAsTouched();

    if (this.form.invalid) {
      return;
    }

    this.formSubmit.emit(this.form.getRawValue());
  }

  protected errorFor(controlName: string): string | null {
    const control = this.form.get(controlName);
    if (!control || control.valid || (!control.touched && !control.dirty)) {
      return null;
    }
    return this.messageForErrors(control.errors);
  }

  protected formError(): string | null {
    if (!this.submitted() && !this.form.dirty) {
      return null;
    }
    if (this.form.hasError('dateRange')) {
      return 'La fecha de fin debe ser posterior a la fecha de inicio.';
    }
    if (this.form.hasError('capacityOverflow')) {
      return 'La suma de inscritos y reservas en curso no puede superar la capacidad.';
    }
    return null;
  }

  private validateRange(control: AbstractControl): ValidationErrors | null {
    const start = control.get('startDatetime')?.value;
    const end = control.get('endDatetime')?.value;
    if (!start || !end) {
      return null;
    }
    return new Date(end).getTime() > new Date(start).getTime() ? null : { dateRange: true };
  }

  private validateCapacity(control: AbstractControl): ValidationErrors | null {
    const capacity = Number(control.get('capacity')?.value);
    const booked = Number(control.get('bookedParticipants')?.value ?? 0);
    const reserved = this.reservedParticipants();

    if (!Number.isFinite(capacity)) {
      return null;
    }

    return booked + reserved > capacity ? { capacityOverflow: true } : null;
  }

  private messageForErrors(errors: ValidationErrors | null): string | null {
    if (!errors) {
      return null;
    }
    if (errors['required']) {
      return 'Este campo es obligatorio.';
    }
    if (errors['min']) {
      return `El valor debe ser como mínimo ${errors['min'].min}.`;
    }
    if (errors['integer']) {
      return 'Introduce un número entero.';
    }
    return 'Valor no válido.';
  }
}

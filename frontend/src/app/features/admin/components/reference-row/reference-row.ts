import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ReferenceItem, ReferenceKind } from '../../../../core/models/reference.model';
import { formatDate } from '../../../../shared/utils/format.util';

@Component({
  selector: 'app-reference-row',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="event-row flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-4"
      [class.event-row-inactive]="!isActive()"
    >
      <div class="event-data flex min-w-0 flex-1 items-center gap-4">
        <div
          class="event-avatar"
          [class.event-avatar-active]="isActive()"
          [class.event-avatar-inactive]="!isActive()"
        >
          <span aria-hidden="true">{{ initial() }}</span>
        </div>

        <div class="min-w-0">
          <p class="line-clamp-1 font-semibold text-gray-900">{{ item().name }}</p>
          <p class="truncate text-sm text-gray-500">{{ item().slug }}</p>
          @if (kind() === 'locations') {
            <p class="mt-1 text-xs text-gray-500">
              {{ item().city || 'Sin ciudad' }} · {{ item().country || 'Sin país' }}
            </p>
          }
          @if (kind() === 'hosts' && item().contactEmail) {
            <p class="mt-1 truncate text-xs text-gray-500">{{ item().contactEmail }}</p>
          }
          @if (kind() !== 'locations' && item().description) {
            <p class="mt-1 line-clamp-1 text-xs text-gray-500">{{ item().description }}</p>
          }
          <p class="mt-1 text-xs text-gray-400">Alta: {{ formatDate(item().created_At) }}</p>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <span
          class="badge"
          [class.badge-active]="isActive()"
          [class.badge-inactive]="!isActive()"
        >
          {{ isActive() ? 'Activa' : 'Inactiva' }}
        </span>
      </div>

      <div class="flex items-center gap-2 sm:justify-end">
        <button
          type="button"
          class="icon-button"
          [attr.aria-label]="'Editar ' + item().name"
          title="Editar"
          (click)="edit.emit(item())"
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
          [disabled]="deleting()"
          [attr.aria-label]="'Eliminar ' + item().name"
          [title]="deleting() ? 'Eliminando...' : 'Eliminar'"
          (click)="remove.emit(item())"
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
  `
})
export class ReferenceRow {
  item = input.required<ReferenceItem>();
  kind = input.required<ReferenceKind>();
  deleting = input(false);

  edit = output<ReferenceItem>();
  remove = output<ReferenceItem>();

  protected readonly formatDate = formatDate;

  protected readonly isActive = computed(
    () => this.item().isActive && this.item().status === 'active'
  );

  protected readonly initial = computed(() =>
    this.item().name.trim().charAt(0).toUpperCase()
  );
}

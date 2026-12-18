import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { AdminProfile, UserRole } from '../../../../core/models/auth.model';
import { UserAvatar } from '../../../../shared/components/user-avatar/user-avatar';
import { formatDate } from '../../../../shared/utils/format.util';
import {
  hasProfileData as checkProfileData,
  profileDisplayName,
  profileEmailClass,
  profileEmailLabel,
  profileFullName,
  profileLocation,
  profileRoleClass,
  profileRoleLabel,
  profileStatusClass,
  profileStatusLabel
} from '../../../../shared/utils/profile.util';

@Component({
  selector: 'app-admin-profile-row',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UserAvatar],
  template: `
    <div
      class="flex flex-col gap-3 p-4 transition-colors hover:bg-gray-50/70 sm:flex-row sm:items-center sm:gap-4"
    >
      <div class="flex min-w-0 flex-1 items-center gap-4">
        <app-user-avatar
          size="md"
          [name]="displayName()"
          [avatarUrl]="profile().profile?.avatarUrl ?? null"
        />

        <div class="min-w-0">
          <p class="truncate font-semibold text-gray-900">{{ profile().user.name }}</p>
          <p class="truncate text-sm text-gray-500">{{ profile().user.email }}</p>
          <div class="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-gray-500">
            <span>
              <strong class="font-semibold text-gray-900">{{ fullName() }}</strong>
              · Nombre real
            </span>
            <span>
              <strong class="font-semibold text-gray-900">{{ phone() }}</strong>
              · Teléfono
            </span>
            <span>
              <strong class="font-semibold text-gray-900">{{ location() }}</strong>
              · Ubicación
            </span>
            <span>
              <strong class="font-semibold text-gray-900">{{ birthDate() }}</strong>
              · Nacimiento
            </span>
            <span>Alta: {{ formatDate(profile().user.created_At) }}</span>
          </div>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2 sm:max-w-[18rem] sm:justify-end">
        <span [class]="'badge ' + roleClass()">{{ roleLabel() }}</span>
        <span [class]="'badge ' + statusClass()">{{ statusLabel() }}</span>
        <span [class]="'badge ' + emailClass()">{{ emailLabel() }}</span>
        @if (!hasProfileData()) {
          <span class="badge badge-inactive">Perfil sin completar</span>
        }
      </div>

      <div class="flex flex-wrap items-center gap-2 sm:justify-end">
        @if (editingRole()) {
          <select
            class="input-field py-1 text-xs"
            [value]="roleValue()"
            [disabled]="busy()"
            (change)="onRoleChange($event)"
            aria-label="Rol del usuario"
          >
            <option value="USER">USER</option>
            <option value="ADMIN">ADMIN</option>
          </select>
        } @else {
          <button
            type="button"
            class="icon-button disabled:cursor-not-allowed disabled:opacity-40"
            [disabled]="busy()"
            [attr.aria-label]="'Editar rol de ' + profile().user.name"
            title="Editar rol"
            (click)="editRole()"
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
        }
        <button
          type="button"
          class="button-secondary text-xs"
          [disabled]="busy()"
          (click)="toggleActivation()"
        >
          {{ profile().user.isActive ? 'Desactivar' : 'Activar' }}
        </button>
        <button
          type="button"
          class="icon-button icon-button-danger disabled:cursor-not-allowed disabled:opacity-40"
          [disabled]="busy()"
          (click)="requestDelete()"
          [attr.aria-label]="'Eliminar usuario ' + profile().user.name"
          title="Eliminar"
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
export class AdminProfileRow {
  readonly profile = input.required<AdminProfile>();
  readonly busy = input(false);
  readonly roleChange = output<UserRole>();
  readonly activationChange = output<boolean>();
  readonly deleteRequest = output<void>();

  protected readonly formatDate = formatDate;
  protected readonly displayName = computed(() => profileDisplayName(this.profile()));
  protected readonly fullName = computed(() => profileFullName(this.profile()));
  protected readonly hasProfileData = computed(() => checkProfileData(this.profile()));
  protected readonly location = computed(() => profileLocation(this.profile()));
  protected readonly roleClass = computed(() => profileRoleClass(this.profile()));
  protected readonly roleLabel = computed(() => profileRoleLabel(this.profile()));
  protected readonly statusLabel = computed(() => profileStatusLabel(this.profile()));
  protected readonly statusClass = computed(() => profileStatusClass(this.profile()));
  protected readonly emailLabel = computed(() => profileEmailLabel(this.profile()));
  protected readonly emailClass = computed(() => profileEmailClass(this.profile()));
  protected readonly phone = computed(() => this.profile().profile?.phone?.trim() || '—');
  protected readonly editingRole = signal(false);
  protected readonly birthDate = computed(() =>
    formatDate(this.profile().profile?.birthDate ?? undefined)
  );
  protected readonly roleValue = computed<UserRole>(() =>
    this.profile().user.role ?? (this.profile().user.canManage ? 'ADMIN' : 'USER')
  );

  protected editRole(): void {
    this.editingRole.set(true);
  }

  protected onRoleChange(event: Event): void {
    const role = (event.target as HTMLSelectElement).value as UserRole;
    this.editingRole.set(false);
    if (role !== this.roleValue()) {
      this.roleChange.emit(role);
    }
  }

  protected toggleActivation(): void {
    this.activationChange.emit(!this.profile().user.isActive);
  }

  protected requestDelete(): void {
    this.deleteRequest.emit();
  }
}

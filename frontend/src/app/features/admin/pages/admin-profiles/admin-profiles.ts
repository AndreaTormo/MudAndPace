import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import Swal from 'sweetalert2';
import { AdminProfile, UserRole } from '../../../../core/models/auth.model';
import {
  AdminProfileRoleFilter,
  AdminProfilesStore
} from '../../../../core/stores/admin-profiles.store';
import { EmptyState } from '../../../../shared/components/empty-state/empty-state';
import { ErrorState } from '../../../../shared/components/error-state/error-state';
import { Pagination } from '../../../../shared/components/pagination/pagination';
import { SkeletonLoader } from '../../../../shared/components/skeleton-loader/skeleton-loader';
import { AdminProfileRow } from '../../components/admin-profile-row/admin-profile-row';

@Component({
  selector: 'app-admin-profiles',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, AdminProfileRow, SkeletonLoader, EmptyState, ErrorState, Pagination],
  template: `
    <div class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div class="mb-8">
        <nav class="mb-4 flex flex-wrap items-center gap-2 text-sm text-gray-500">
          <a routerLink="/events" class="hover:text-gray-800 hover:underline">Eventos</a>
          <span>/</span>
          <span>Administración</span>
          <span>/</span>
          <span class="font-medium text-gray-800">Perfiles de usuarios</span>
        </nav>
        <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 class="text-2xl font-semibold text-gray-900">Perfiles de usuarios</h1>
            <p class="mt-0.5 text-sm text-gray-500">
              Consulta las cuentas registradas y el estado de sus perfiles.
            </p>
          </div>
          <span class="badge bg-brand/10 text-brand">Administración</span>
        </div>
      </div>

      @if (store.actionError()) {
        <p class="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {{ store.actionError() }}
        </p>
      }
      @if (store.notice()) {
        <p class="mb-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          {{ store.notice() }}
        </p>
      }

      @if (!store.loading() && !store.error()) {
        <div class="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div class="glass-panel rounded-2xl p-4">
            <p class="text-xs font-semibold uppercase tracking-wider text-gray-400">
              Usuarios totales
            </p>
            <p class="mt-2 text-2xl font-semibold text-gray-900">{{ store.count() }}</p>
            <p class="mt-1 text-xs text-gray-500">Cuentas no eliminadas</p>
          </div>
          <div class="glass-panel rounded-2xl p-4">
            <p class="text-xs font-semibold uppercase tracking-wider text-gray-400">
              Administradores
            </p>
            <p class="mt-2 text-2xl font-semibold text-gray-900">{{ store.adminCount() }}</p>
            <p class="mt-1 text-xs text-gray-500">Con rol ADMIN</p>
          </div>
          <div class="glass-panel rounded-2xl p-4">
            <p class="text-xs font-semibold uppercase tracking-wider text-gray-400">
              Cuentas activas
            </p>
            <p class="mt-2 text-2xl font-semibold text-gray-900">{{ store.activeCount() }}</p>
            <p class="mt-1 text-xs text-gray-500">Disponibles para iniciar sesión</p>
          </div>
          <div class="glass-panel rounded-2xl p-4">
            <p class="text-xs font-semibold uppercase tracking-wider text-gray-400">
              Perfiles incompletos
            </p>
            <p class="mt-2 text-2xl font-semibold text-gray-900">{{ store.incompleteCount() }}</p>
            <p class="mt-1 text-xs text-gray-500">Sin datos personales</p>
          </div>
        </div>
      }

      @if (store.loading()) {
        <app-skeleton-loader [count]="6" />
      } @else if (store.error()) {
        <app-error-state [message]="store.error()!" (retry)="load()" />
      } @else if (store.isEmpty()) {
        <app-empty-state
          title="No hay perfiles todavía"
          message="Los usuarios registrados aparecerán aquí con sus datos personales."
        />
      } @else {
        <section
          class="mb-5 flex flex-col gap-3 rounded-2xl border border-gray-200 bg-surface/80 p-4 shadow-sm backdrop-blur-sm sm:flex-row sm:items-center sm:justify-between"
          aria-label="Filtrar perfiles por rol"
        >
          <div>
            <h2 class="text-sm font-semibold text-gray-900">Filtrar por tipo de cuenta</h2>
            <p class="mt-0.5 text-xs text-gray-500">
              Elige qué usuarios quieres ver en el listado.
            </p>
          </div>
          <div
            class="inline-flex w-full flex-wrap gap-1 rounded-xl bg-gray-100 p-1 sm:w-auto"
            role="group"
            aria-label="Tipo de cuenta"
          >
            @for (filter of roleFilters; track filter.value) {
              <button
                type="button"
                [class]="filterClass(filter.value)"
                [attr.aria-pressed]="store.roleFilter() === filter.value"
                (click)="store.setRoleFilter(filter.value)"
              >
                {{ filter.label }}
                <span
                  class="ml-1.5 rounded-full px-2 py-0.5 text-xs font-semibold"
                  [class]="store.roleFilter() === filter.value ? 'bg-brand/15 text-brand' : 'bg-gray-200 text-gray-700'"
                >
                  {{ filterCount(filter.value) }}
                </span>
              </button>
            }
          </div>
        </section>

        @if (store.filteredProfiles().length === 0) {
          <app-empty-state
            title="No hay cuentas con este rol"
            message="Prueba con otro filtro para consultar los perfiles disponibles."
          />
        } @else {
          <div class="divide-y divide-gray-100 overflow-hidden rounded-2xl border border-gray-200 bg-surface/80 shadow-sm backdrop-blur-sm">
            @for (item of store.visibleProfiles(); track item.user._id) {
              <app-admin-profile-row
                [profile]="item"
                [busy]="store.mutatingId() === item.user._id"
                (roleChange)="changeRole(item.user._id, $event)"
                (activationChange)="changeActivation(item.user._id, $event)"
                (deleteRequest)="deleteUser(item)"
              />
            }
          </div>

          <div class="mt-6">
            <app-pagination
              [pagination]="store.pagination()"
              label="perfiles"
              (pageChange)="store.setPage($event)"
            />
          </div>
        }
      }
    </div>
  `
})
export class AdminProfilesPage implements OnInit {
  protected readonly store = inject(AdminProfilesStore);
  protected readonly roleFilters: { label: string; value: AdminProfileRoleFilter }[] = [
    { label: 'Todos', value: 'all' },
    { label: 'Usuarios', value: 'USER' },
    { label: 'Administradores', value: 'ADMIN' }
  ];

  ngOnInit(): void {
    void this.store.load();
  }

  protected load(): void {
    void this.store.load();
  }

  protected filterClass(filter: AdminProfileRoleFilter): string {
    const base =
      'flex min-h-10 items-center justify-center rounded-lg px-3 py-2 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50';
    return this.store.roleFilter() === filter
      ? `${base} bg-white text-gray-900 shadow-sm`
      : `${base} text-gray-600 hover:bg-white/70 hover:text-gray-900`;
  }

  protected filterCount(filter: AdminProfileRoleFilter): number {
    if (filter === 'USER') return this.store.userCount();
    if (filter === 'ADMIN') return this.store.adminCount();
    return this.store.count();
  }

  protected async changeRole(userId: string, role: UserRole): Promise<void> {
    const profile = this.store.profiles().find((item) => item.user._id === userId);
    const result = await Swal.fire({
      title: '¿Cambiar rol?',
      text: `La cuenta de «${profile?.user.name ?? 'este usuario'}» pasará a tener rol ${role}.`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#A3B18A',
      cancelButtonColor: 'rgb(var(--line))',
      confirmButtonText: 'Sí, cambiar rol',
      cancelButtonText: 'Cancelar'
    });

    if (result.isConfirmed && (await this.store.updateUser(userId, { role }))) {
      await Swal.fire({
        icon: 'success',
        title: 'Rol actualizado',
        timer: 1600,
        showConfirmButton: false
      });
    }
  }

  protected async changeActivation(userId: string, isActive: boolean): Promise<void> {
    const profile = this.store.profiles().find((item) => item.user._id === userId);
    const result = await Swal.fire({
      title: isActive ? '¿Activar usuario?' : '¿Desactivar usuario?',
      text: `La cuenta de «${profile?.user.name ?? 'este usuario'}» ${
        isActive ? 'podrá' : 'no podrá'
      } iniciar sesión.`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#A3B18A',
      cancelButtonColor: 'rgb(var(--line))',
      confirmButtonText: isActive ? 'Sí, activar' : 'Sí, desactivar',
      cancelButtonText: 'Cancelar'
    });

    if (result.isConfirmed && (await this.store.setActivation(userId, isActive))) {
      await Swal.fire({
        icon: 'success',
        title: isActive ? 'Usuario activado' : 'Usuario desactivado',
        timer: 1600,
        showConfirmButton: false
      });
    }
  }

  protected async deleteUser(item: AdminProfile): Promise<void> {
    const result = await Swal.fire({
      title: '¿Eliminar usuario?',
      text: `La cuenta de «${item.user.name}» se desactivará y no podrá iniciar sesión.`,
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
    if (await this.store.deleteUser(item.user._id)) {
      await Swal.fire({
        icon: 'success',
        title: 'Usuario eliminado',
        timer: 1800,
        showConfirmButton: false
      });
    }
  }
}

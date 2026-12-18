import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AdminProfile, UpdateUserPayload } from '../models/auth.model';
import { PaginationMeta } from '../models/pagination.model';
import { UserService } from '../services/user.service';
import { hasProfileData } from '../../shared/utils/profile.util';

const PAGE_SIZE = 10;

export type AdminProfileRoleFilter = 'all' | 'USER' | 'ADMIN';

function hasAdminRole(profile: AdminProfile): boolean {
  return profile.user.role ? profile.user.role === 'ADMIN' : profile.user.canManage === true;
}

@Injectable({ providedIn: 'root' })
export class AdminProfilesStore {
  private readonly users = inject(UserService);

  private readonly _profiles = signal<AdminProfile[]>([]);
  private readonly _roleFilter = signal<AdminProfileRoleFilter>('all');
  private readonly _loading = signal(false);
  private readonly _error = signal<string | null>(null);
  private readonly _loaded = signal(false);
  private readonly _page = signal(1);
  private readonly _mutatingId = signal<string | null>(null);
  private readonly _actionError = signal<string | null>(null);
  private readonly _notice = signal<string | null>(null);

  readonly profiles = this._profiles.asReadonly();
  readonly roleFilter = this._roleFilter.asReadonly();
  readonly mutatingId = this._mutatingId.asReadonly();
  readonly actionError = this._actionError.asReadonly();
  readonly notice = this._notice.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();
  readonly loaded = this._loaded.asReadonly();

  readonly count = computed(() => this._profiles().length);
  readonly adminCount = computed(
    () => this._profiles().filter(hasAdminRole).length
  );
  readonly userCount = computed(() => this.count() - this.adminCount());
  readonly filteredProfiles = computed(() => {
    const filter = this._roleFilter();
    if (filter === 'all') return this._profiles();
    return this._profiles().filter((profile) => hasAdminRole(profile) === (filter === 'ADMIN'));
  });
  readonly activeCount = computed(
    () =>
      this._profiles().filter(
        (item) =>
          item.user.isActive &&
          item.user.status !== 'inactive' &&
          item.user.status !== 'blocked'
      ).length
  );
  readonly incompleteCount = computed(
    () => this._profiles().filter((item) => !hasProfileData(item)).length
  );
  readonly isEmpty = computed(
    () => !this._loading() && !this._error() && this._profiles().length === 0
  );

  readonly pagination = computed<PaginationMeta>(() => {
    const total = this.filteredProfiles().length;
    const totalPages = Math.ceil(total / PAGE_SIZE);
    return {
      total,
      page: Math.min(this._page(), Math.max(1, totalPages)),
      limit: PAGE_SIZE,
      totalPages
    };
  });

  readonly visibleProfiles = computed(() => {
    const { page, limit } = this.pagination();
    const start = (page - 1) * limit;
    return this.filteredProfiles().slice(start, start + limit);
  });

  setRoleFilter(filter: AdminProfileRoleFilter): void {
    this._roleFilter.set(filter);
    this._page.set(1);
  }

  setPage(page: number): void {
    const { totalPages } = this.pagination();
    this._page.set(Math.max(1, Math.min(page, Math.max(1, totalPages))));
  }

  async load(): Promise<void> {
    if (this._loading()) return;

    this._loading.set(true);
    this._error.set(null);
    this._actionError.set(null);
    this._notice.set(null);

    try {
      const profiles = await firstValueFrom(this.users.getAllProfiles());
      this._profiles.set(profiles);
      this._page.set(1);
      this._loaded.set(true);
    } catch {
      this._error.set('No se han podido cargar los perfiles. Inténtalo de nuevo.');
    } finally {
      this._loading.set(false);
    }
  }

  async updateUser(userId: string, payload: UpdateUserPayload): Promise<boolean> {
    return this.mutate(userId, async () => {
      const updated = await firstValueFrom(this.users.update(userId, payload));
      this._profiles.update((profiles) =>
        profiles.map((item) =>
          item.user._id === userId ? { ...item, user: { ...item.user, ...updated } } : item
        )
      );
      this._notice.set('Usuario actualizado correctamente.');
    });
  }

  async setActivation(userId: string, isActive: boolean): Promise<boolean> {
    return this.mutate(userId, async () => {
      const updated = await firstValueFrom(this.users.setActivation(userId, isActive));
      this._profiles.update((profiles) =>
        profiles.map((item) =>
          item.user._id === userId ? { ...item, user: { ...item.user, ...updated } } : item
        )
      );
      this._notice.set(isActive ? 'Usuario activado correctamente.' : 'Usuario desactivado correctamente.');
    });
  }

  async deleteUser(userId: string): Promise<boolean> {
    return this.mutate(userId, async () => {
      await firstValueFrom(this.users.deleteUser(userId));
      this._profiles.update((profiles) => profiles.filter((item) => item.user._id !== userId));
      this._notice.set('Usuario eliminado correctamente.');
    });
  }

  clearMessages(): void {
    this._actionError.set(null);
    this._notice.set(null);
  }

  private async mutate(userId: string, action: () => Promise<void>): Promise<boolean> {
    if (this._mutatingId()) return false;
    this._mutatingId.set(userId);
    this._actionError.set(null);
    this._notice.set(null);

    try {
      await action();
      return true;
    } catch {
      this._actionError.set('No se ha podido actualizar el usuario.');
      return false;
    } finally {
      this._mutatingId.set(null);
    }
  }
}

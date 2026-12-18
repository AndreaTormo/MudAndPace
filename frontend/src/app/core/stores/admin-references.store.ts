import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  ReferenceDeleteResult,
  ReferenceItem,
  ReferenceKind,
  ReferencePayload
} from '../models/reference.model';
import { AdminReferenceService } from '../services/admin-reference.service';

@Injectable({ providedIn: 'root' })
export class AdminReferencesStore {
  private readonly references = inject(AdminReferenceService);

  private readonly _kind = signal<ReferenceKind>('categories');
  private readonly _items = signal<ReferenceItem[]>([]);
  private readonly _loading = signal(false);
  private readonly _error = signal<string | null>(null);
  private readonly _actionError = signal<string | null>(null);
  private readonly _notice = signal<string | null>(null);
  private readonly _saving = signal(false);
  private readonly _deletingId = signal<string | null>(null);

  readonly kind = this._kind.asReadonly();
  readonly items = this._items.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();
  readonly actionError = this._actionError.asReadonly();
  readonly notice = this._notice.asReadonly();
  readonly saving = this._saving.asReadonly();
  readonly deletingId = this._deletingId.asReadonly();

  readonly count = computed(() => this._items().length);
  readonly activeCount = computed(
    () => this._items().filter((item) => item.isActive && item.status === 'active').length
  );
  readonly inactiveCount = computed(() => this.count() - this.activeCount());
  readonly isEmpty = computed(
    () => !this._loading() && !this._error() && this._items().length === 0
  );

  async load(kind: ReferenceKind): Promise<void> {
    if (this._loading()) return;
    this._kind.set(kind);
    this._loading.set(true);
    this._error.set(null);
    this._actionError.set(null);
    this._notice.set(null);

    try {
      const items = await firstValueFrom(this.references.list(kind));
      this._items.set(items);
    } catch {
      this._error.set('No se han podido cargar las referencias. Inténtalo de nuevo.');
    } finally {
      this._loading.set(false);
    }
  }

  async save(kind: ReferenceKind, payload: ReferencePayload, id?: string): Promise<boolean> {
    if (this._saving()) return false;
    this._saving.set(true);
    this._actionError.set(null);
    this._notice.set(null);

    try {
      const saved = id
        ? await firstValueFrom(this.references.update(kind, id, payload))
        : await firstValueFrom(this.references.create(kind, payload));
      this._items.update((items) =>
        id
          ? items.map((item) => (item._id === id ? saved : item))
          : [...items, saved].sort((a, b) => a.name.localeCompare(b.name))
      );
      this._notice.set(id ? 'Referencia actualizada correctamente.' : 'Referencia creada correctamente.');
      return true;
    } catch {
      this._actionError.set('No se ha podido guardar la referencia. Revisa los datos.');
      return false;
    } finally {
      this._saving.set(false);
    }
  }

  async remove(kind: ReferenceKind, id: string): Promise<ReferenceDeleteResult | null> {
    if (this._deletingId()) return null;
    this._deletingId.set(id);
    this._actionError.set(null);
    this._notice.set(null);

    try {
      const result = await firstValueFrom(this.references.remove(kind, id));
      this._items.update((items) => items.filter((item) => item._id !== id));
      this._notice.set(
        result.mode === 'soft'
          ? 'La referencia se ha desactivado porque tiene eventos asociados.'
          : 'Referencia eliminada definitivamente.'
      );
      return result;
    } catch {
      this._actionError.set('No se ha podido eliminar la referencia.');
      return null;
    } finally {
      this._deletingId.set(null);
    }
  }

  clearMessages(): void {
    this._actionError.set(null);
    this._notice.set(null);
  }
}

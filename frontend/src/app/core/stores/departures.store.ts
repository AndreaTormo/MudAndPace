import { Injectable, computed, signal } from '@angular/core';
import { Departure } from '../models/departure.model';

function sortByStart(list: Departure[]): Departure[] {
  return [...list].sort(
    (a, b) => new Date(a.startDatetime).getTime() - new Date(b.startDatetime).getTime()
  );
}

@Injectable({ providedIn: 'root' })
export class DeparturesStore {
  private readonly _departures = signal<Departure[]>([]);
  private readonly _loading = signal(false);
  private readonly _error = signal<string | null>(null);
  private readonly _loaded = signal(false);
  private readonly _deletedDepartures = signal<Departure[]>([]);
  private readonly _deletedLoading = signal(false);
  private readonly _deletedError = signal<string | null>(null);
  private readonly _deletedLoaded = signal(false);

  readonly departures = this._departures.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();
  readonly loaded = this._loaded.asReadonly();
  readonly deletedDepartures = this._deletedDepartures.asReadonly();
  readonly deletedLoading = this._deletedLoading.asReadonly();
  readonly deletedError = this._deletedError.asReadonly();
  readonly deletedLoaded = this._deletedLoaded.asReadonly();

  readonly count = computed(() => this._departures().length);
  readonly isEmpty = computed(
    () => !this._loading() && !this._error() && this._departures().length === 0
  );

  setLoading(value: boolean): void {
    this._loading.set(value);
  }

  setError(value: string | null): void {
    this._error.set(value);
  }

  setDepartures(list: Departure[]): void {
    this._departures.set(sortByStart(list));
    this._loaded.set(true);
  }

  patchDeparture(updated: Departure): void {
    this._departures.update((list) =>
      sortByStart(list.map((departure) => (departure._id === updated._id ? updated : departure)))
    );
  }

  upsertDeparture(updated: Departure): void {
    this._departures.update((list) => {
      const exists = list.some((departure) => departure._id === updated._id);
      const next = exists
        ? list.map((departure) => (departure._id === updated._id ? updated : departure))
        : [...list, updated];
      return sortByStart(next);
    });
  }

  removeDeparture(id: string): void {
    this._departures.update((list) => list.filter((departure) => departure._id !== id));
  }

  setDeletedDepartures(list: Departure[]): void {
    this._deletedDepartures.set(sortByStart(list));
    this._deletedLoaded.set(true);
  }

  setDeletedLoading(value: boolean): void {
    this._deletedLoading.set(value);
  }

  setDeletedError(value: string | null): void {
    this._deletedError.set(value);
    this._deletedLoading.set(false);
  }

  removeDeletedDeparture(id: string): void {
    this._deletedDepartures.update((list) =>
      list.filter((departure) => departure._id !== id)
    );
  }

  reset(): void {
    this._departures.set([]);
    this._loading.set(false);
    this._error.set(null);
    this._loaded.set(false);
    this._deletedDepartures.set([]);
    this._deletedLoading.set(false);
    this._deletedError.set(null);
    this._deletedLoaded.set(false);
  }
}

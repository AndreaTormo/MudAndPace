import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  computed,
  inject,
  signal,
  viewChild
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import Swal from 'sweetalert2';
import {
  REFERENCE_KIND_LABELS,
  ReferenceItem,
  ReferenceKind,
  ReferencePayload,
  ReferenceStatus
} from '../../../../core/models/reference.model';
import { PaginationMeta } from '../../../../core/models/pagination.model';
import { AdminReferencesStore } from '../../../../core/stores/admin-references.store';
import { DepartureSectionTabs } from '../../../departures/components/departure-section-tabs/departure-section-tabs';
import { EmptyState } from '../../../../shared/components/empty-state/empty-state';
import { ErrorState } from '../../../../shared/components/error-state/error-state';
import { Pagination } from '../../../../shared/components/pagination/pagination';
import { SkeletonLoader } from '../../../../shared/components/skeleton-loader/skeleton-loader';
import { ReferenceRow } from '../../components/reference-row/reference-row';

type ReferenceStatusFilter = '' | 'active' | 'inactive';

const PAGE_SIZE = 10;

@Component({
  selector: 'app-admin-references',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    DepartureSectionTabs,
    ReferenceRow,
    SkeletonLoader,
    EmptyState,
    ErrorState,
    Pagination
  ],
  template: `
    <div class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div class="mb-6">
        <nav class="mb-4 flex flex-wrap items-center gap-2 text-sm text-gray-500">
          <a routerLink="/events" class="hover:text-gray-800 hover:underline">Eventos</a>
          <span>/</span>
          <a routerLink="/departures" class="hover:text-gray-800 hover:underline">Salidas</a>
          <span>/</span>
          <span class="font-medium text-gray-800">{{ title() }}</span>
        </nav>
        <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 class="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
              {{ title() }}
            </h1>
            <p class="mt-2 text-sm font-medium text-gray-500">{{ subtitle() }}</p>
          </div>
          <span class="badge bg-brand/10 text-brand">Administración</span>
        </div>
      </div>

      <app-departure-section-tabs />

      <div class="mb-6 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <form
          class="grid flex-1 gap-3 rounded-2xl border border-gray-200 bg-surface/80 p-4 shadow-sm backdrop-blur-sm sm:grid-cols-2 lg:grid-cols-4"
          aria-label="Filtrar referencias"
        >
          <div class="sm:col-span-2">
            <label class="form-label" [attr.for]="'reference-search-' + kind()">Buscar</label>
            <input
              [attr.id]="'reference-search-' + kind()"
              type="search"
              class="form-input"
              [placeholder]="searchPlaceholder()"
              [value]="search()"
              (input)="setSearch($any($event.target).value)"
            />
          </div>

          <div>
            <label class="form-label" [attr.for]="'reference-status-' + kind()">Estado</label>
            <select
              [attr.id]="'reference-status-' + kind()"
              class="form-input"
              [value]="statusFilter()"
              (change)="setStatusFilter($any($event.target).value)"
            >
              <option value="">Todas</option>
              <option value="active">Activas</option>
              <option value="inactive">Inactivas</option>
            </select>
          </div>

          @if (kind() === 'locations') {
            <div>
              <label class="form-label" for="reference-city">Ciudad</label>
              <select
                id="reference-city"
                class="form-input"
                [value]="cityFilter()"
                (change)="setCityFilter($any($event.target).value)"
              >
                <option value="">Todas</option>
                @for (city of cities(); track city) {
                  <option [value]="city">{{ city }}</option>
                }
              </select>
            </div>
          } @else {
            <div class="flex items-end">
              <button type="button" class="button-secondary w-full" (click)="clearFilters()">
                Limpiar filtros
              </button>
            </div>
          }

          @if (kind() === 'locations') {
            <div class="flex items-end sm:col-span-2 lg:col-span-4">
              <button type="button" class="button-secondary" (click)="clearFilters()">
                Limpiar filtros
              </button>
            </div>
          }
        </form>

        <button
          type="button"
          class="button-primary shrink-0 self-start whitespace-nowrap sm:self-end"
          (click)="startNew()"
        >
          + Nueva referencia
        </button>
      </div>

      <div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section>
          @if (store.loading()) {
            <app-skeleton-loader [count]="6" />
          } @else if (store.error()) {
            <app-error-state [message]="store.error()!" (retry)="load()" />
          } @else if (store.isEmpty()) {
            <app-empty-state
              title="No hay referencias todavía"
              message="Crea la primera referencia con el formulario de la derecha."
            >
              <button type="button" class="button-primary" (click)="startNew()">
                + Nueva referencia
              </button>
            </app-empty-state>
          } @else if (filteredItems().length === 0) {
            <app-empty-state
              title="No hay referencias con estos filtros"
              message="Prueba a cambiar la búsqueda o a limpiar los filtros."
            >
              <button type="button" class="button-secondary" (click)="clearFilters()">
                Limpiar filtros
              </button>
            </app-empty-state>
          } @else {
            <div
              class="divide-y divide-gray-200 overflow-hidden rounded-2xl border border-gray-200 bg-surface/80 shadow-sm backdrop-blur-sm dark:divide-line dark:border-line"
            >
              @for (item of visibleItems(); track item._id) {
                <app-reference-row
                  [item]="item"
                  [kind]="kind()"
                  [deleting]="store.deletingId() === item._id"
                  (edit)="edit($event)"
                  (remove)="remove($event)"
                />
              }
            </div>

            <div class="mt-6">
              <app-pagination
                [pagination]="pagination()"
                label="referencias"
                (pageChange)="setPage($event)"
              />
            </div>
          }
        </section>

        <aside class="glass-panel h-fit rounded-2xl p-5" #formPanel>
          <div class="flex items-start justify-between gap-3">
            <div>
              <h2 class="text-lg font-semibold text-gray-900">
                {{ editingId() ? 'Editar referencia' : 'Nueva referencia' }}
              </h2>
              <p class="mt-1 text-sm text-gray-500">
                Los cambios se aplican inmediatamente al catálogo.
              </p>
            </div>
          </div>

          @if (store.actionError()) {
            <p class="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {{ store.actionError() }}
            </p>
          }
          @if (store.notice()) {
            <p class="mt-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
              {{ store.notice() }}
            </p>
          }

          <form class="mt-5 space-y-4" [formGroup]="form" (ngSubmit)="save()">
            <div class="space-y-3">
              <h3 class="text-xs font-semibold uppercase tracking-wider text-gray-400">
                Datos básicos
              </h3>

              <div>
                <label class="form-label">
                  Nombre
                  <input class="form-input mt-1" formControlName="name" #nameInput />
                </label>
                @if (form.controls.name.touched && form.controls.name.invalid) {
                  <p class="form-error" role="alert">El nombre es obligatorio.</p>
                }
              </div>

              <div>
                <label class="form-label">
                  Slug <span class="font-normal text-gray-400">(opcional)</span>
                  <input
                    class="form-input mt-1"
                    formControlName="slug"
                    placeholder="se-genera-automaticamente"
                  />
                </label>
              </div>

              @if (kind() !== 'locations') {
                <div>
                  <label class="form-label">
                    Descripción
                    <textarea
                      class="form-input mt-1"
                      rows="3"
                      formControlName="description"
                    ></textarea>
                  </label>
                </div>
              }
            </div>

            @if (kind() === 'hosts') {
              <div class="space-y-3 border-t border-gray-100 pt-4">
                <h3 class="text-xs font-semibold uppercase tracking-wider text-gray-400">
                  Contacto
                </h3>
                <div>
                  <label class="form-label">
                    Email de contacto
                    <input
                      class="form-input mt-1"
                      type="email"
                      formControlName="contactEmail"
                    />
                  </label>
                </div>
                <div>
                  <label class="form-label">
                    Web
                    <input class="form-input mt-1" formControlName="website" />
                  </label>
                </div>
              </div>
            }

            @if (kind() === 'locations') {
              <div class="space-y-3 border-t border-gray-100 pt-4">
                <h3 class="text-xs font-semibold uppercase tracking-wider text-gray-400">
                  Ubicación
                </h3>
                <div class="grid grid-cols-2 gap-3">
                  <div>
                    <label class="form-label">
                      Ciudad
                      <input class="form-input mt-1" formControlName="city" />
                    </label>
                  </div>
                  <div>
                    <label class="form-label">
                      País
                      <input class="form-input mt-1" formControlName="country" />
                    </label>
                  </div>
                </div>
                <div class="grid grid-cols-2 gap-3">
                  <div>
                    <label class="form-label">
                      Latitud
                      <input
                        class="form-input mt-1"
                        type="number"
                        step="any"
                        formControlName="lat"
                      />
                    </label>
                  </div>
                  <div>
                    <label class="form-label">
                      Longitud
                      <input
                        class="form-input mt-1"
                        type="number"
                        step="any"
                        formControlName="lng"
                      />
                    </label>
                  </div>
                </div>
              </div>
            }

            <div class="space-y-3 border-t border-gray-100 pt-4">
              <h3 class="text-xs font-semibold uppercase tracking-wider text-gray-400">
                Publicación
              </h3>
              <div>
                <label class="form-label">
                  Imagen (URL)
                  <input class="form-input mt-1" formControlName="imageUrl" />
                </label>
              </div>

              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="form-label">
                    Estado
                    <select class="form-input mt-1" formControlName="status">
                      <option value="active">Activa</option>
                      <option value="inactive">Inactiva</option>
                    </select>
                  </label>
                </div>
                <label class="flex items-center gap-2 pt-7 text-sm font-medium text-gray-700">
                  <input type="checkbox" formControlName="isActive" class="h-4 w-4 rounded border-gray-300" />
                  Visible
                </label>
              </div>
            </div>

            <div class="flex gap-2 border-t border-gray-100 pt-4">
              <button type="submit" class="button-primary flex-1" [disabled]="store.saving()">
                {{ store.saving() ? 'Guardando...' : editingId() ? 'Guardar cambios' : 'Crear' }}
              </button>
              @if (editingId()) {
                <button type="button" class="button-secondary" (click)="resetForm()">Cancelar</button>
              }
            </div>
          </form>
        </aside>
      </div>
    </div>
  `
})
export class AdminReferencesPage implements OnInit {
  protected readonly store = inject(AdminReferencesStore);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);

  private readonly formPanel = viewChild<ElementRef<HTMLElement>>('formPanel');
  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');

  protected readonly kind = () => this.store.kind();
  protected readonly editingId = signal<string | null>(null);
  protected readonly search = signal('');
  protected readonly statusFilter = signal<ReferenceStatusFilter>('');
  protected readonly cityFilter = signal('');
  private readonly page = signal(1);

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(120)]],
    slug: [''],
    description: [''],
    contactEmail: [''],
    website: [''],
    city: [''],
    country: [''],
    lat: [null as number | null],
    lng: [null as number | null],
    imageUrl: [''],
    status: ['active' as ReferenceStatus],
    isActive: [true]
  });

  protected readonly cities = computed(() =>
    Array.from(
      new Set(
        this.store
          .items()
          .map((item) => item.city?.trim())
          .filter((city): city is string => Boolean(city))
      )
    ).sort((a, b) => a.localeCompare(b))
  );

  protected readonly filteredItems = computed(() => {
    const term = this.search().trim().toLowerCase();
    const status = this.statusFilter();
    const city = this.cityFilter();
    const kind = this.store.kind();

    return this.store.items().filter((item) => {
      const active = item.isActive && item.status === 'active';
      if (status === 'active' && !active) return false;
      if (status === 'inactive' && active) return false;
      if (kind === 'locations' && city && (item.city ?? '').trim() !== city) return false;
      if (!term) return true;

      const haystack = [
        item.name,
        item.slug,
        item.city,
        item.country,
        item.contactEmail,
        item.website
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(term);
    });
  });

  protected readonly pagination = computed<PaginationMeta>(() => {
    const total = this.filteredItems().length;
    const totalPages = Math.ceil(total / PAGE_SIZE);
    return {
      total,
      page: Math.min(this.page(), Math.max(1, totalPages)),
      limit: PAGE_SIZE,
      totalPages
    };
  });

  protected readonly visibleItems = computed(() => {
    const { page, limit } = this.pagination();
    const start = (page - 1) * limit;
    return this.filteredItems().slice(start, start + limit);
  });

  ngOnInit(): void {
    this.resetForm();
    this.load();
  }

  protected title(): string {
    return REFERENCE_KIND_LABELS[this.store.kind()];
  }

  protected subtitle(): string {
    const kind = this.store.kind();
    if (kind === 'categories') return 'Gestiona las categorías de eventos del catálogo.';
    if (kind === 'hosts') return 'Gestiona los organizadores de eventos del catálogo.';
    return 'Gestiona las ubicaciones y destinos de eventos.';
  }

  protected searchPlaceholder(): string {
    const kind = this.store.kind();
    if (kind === 'locations') return 'Buscar por nombre, slug, ciudad o país';
    if (kind === 'hosts') return 'Buscar por nombre, slug, email o web';
    return 'Buscar por nombre o slug';
  }

  protected load(): void {
    void this.store.load(this.routeKind());
  }

  protected setSearch(value: string): void {
    this.search.set(value);
    this.page.set(1);
  }

  protected setStatusFilter(value: string): void {
    this.statusFilter.set(value === 'active' || value === 'inactive' ? value : '');
    this.page.set(1);
  }

  protected setCityFilter(value: string): void {
    this.cityFilter.set(value);
    this.page.set(1);
  }

  protected clearFilters(): void {
    this.search.set('');
    this.statusFilter.set('');
    this.cityFilter.set('');
    this.page.set(1);
  }

  protected setPage(page: number): void {
    const totalPages = this.pagination().totalPages;
    this.page.set(Math.max(1, Math.min(page, Math.max(1, totalPages))));
  }

  protected startNew(): void {
    this.resetForm();
    const panel = this.formPanel()?.nativeElement;
    panel?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    this.nameInput()?.nativeElement.focus({ preventScroll: true });
  }

  protected edit(item: ReferenceItem): void {
    this.editingId.set(item._id);
    this.store.clearMessages();
    this.form.patchValue({
      name: item.name,
      slug: item.slug,
      description: item.description ?? '',
      contactEmail: item.contactEmail ?? '',
      website: item.website ?? '',
      city: item.city ?? '',
      country: item.country ?? '',
      lat: item.coordinates?.[1] ?? null,
      lng: item.coordinates?.[0] ?? null,
      imageUrl: item.imageUrl ?? '',
      status: item.status,
      isActive: item.isActive
    });
    this.formPanel()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const payload = this.buildPayload();
    if (!payload) {
      return;
    }

    const saved = await this.store.save(this.store.kind(), payload, this.editingId() ?? undefined);
    if (saved) {
      this.resetForm();
    }
  }

  protected async remove(item: ReferenceItem): Promise<void> {
    const result = await Swal.fire({
      title: '¿Eliminar referencia?',
      text: `«${item.name}» se desactivará si tiene eventos asociados.`,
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
    const deleted = await this.store.remove(this.store.kind(), item._id);
    if (deleted) {
      await Swal.fire({
        icon: 'success',
        title: deleted.mode === 'soft' ? 'Referencia desactivada' : 'Referencia eliminada',
        text:
          deleted.mode === 'soft'
            ? 'Se conservó porque hay eventos que la utilizan.'
            : 'La referencia se eliminó correctamente.',
        timer: 1800,
        showConfirmButton: false
      });
    }
    if (this.editingId() === item._id) {
      this.resetForm();
    }
  }

  protected resetForm(): void {
    this.editingId.set(null);
    this.form.reset({
      name: '',
      slug: '',
      description: '',
      contactEmail: '',
      website: '',
      city: '',
      country: '',
      lat: null,
      lng: null,
      imageUrl: '',
      status: 'active',
      isActive: true
    });
    this.store.clearMessages();
  }

  private routeKind(): ReferenceKind {
    const kind = this.route.snapshot.data['kind'];
    return kind === 'hosts' || kind === 'locations' ? kind : 'categories';
  }

  private buildPayload(): ReferencePayload | null {
    const value = this.form.getRawValue();
    const text = (input: string | null) => (input ?? '').trim();
    const payload: ReferencePayload = {
      name: text(value.name),
      imageUrl: text(value.imageUrl),
      status: value.status ?? 'active',
      isActive: value.isActive ?? true
    };

    if (text(value.slug)) {
      payload.slug = text(value.slug);
    }

    if (this.store.kind() !== 'locations') {
      payload.description = text(value.description);
    }

    if (this.store.kind() === 'hosts') {
      payload.contactEmail = text(value.contactEmail);
      payload.website = text(value.website);
    }

    if (this.store.kind() === 'locations') {
      payload.city = text(value.city);
      payload.country = text(value.country);
      if (value.lat !== null || value.lng !== null) {
        if (value.lat === null || value.lng === null) {
          void Swal.fire({
            icon: 'warning',
            title: 'Coordenadas incompletas',
            text: 'Indica latitud y longitud juntas o deja ambas vacías.',
            confirmButtonColor: '#A3B18A'
          });
          return null;
        }
        payload.coordinates = [value.lng, value.lat];
      }
    }

    return payload;
  }
}

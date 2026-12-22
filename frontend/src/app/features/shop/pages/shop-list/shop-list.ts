import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, catchError, distinctUntilChanged, firstValueFrom, map, of, switchMap, takeUntil, tap } from 'rxjs';
import {
  DEFAULT_SHOP_FILTERS,
  ShopFilters,
  ShopPagination
} from '../../../../core/models/shop.model';
import { SeoService } from '../../../../core/services/seo.service';
import { ShopService } from '../../../../core/services/shop.service';
import { ShopStore } from '../../../../core/stores/shop.store';
import { ActiveShopFilter, buildActiveShopFilters } from '../../../../core/utils/shop-filter.util';
import { EmptyState } from '../../../../shared/components/empty-state/empty-state';
import { ErrorState } from '../../../../shared/components/error-state/error-state';
import { FilterBar } from '../../../../shared/components/filter-bar/filter-bar';
import { Pagination } from '../../../../shared/components/pagination/pagination';
import { SearchBar } from '../../../../shared/components/search-bar/search-bar';
import { EventShopCard } from '../../components/event-shop-card/event-shop-card';
import { ShopCardSkeleton } from '../../components/shop-card-skeleton/shop-card-skeleton';
import { RevealOnScroll } from '../../../../shared/directives/reveal-on-scroll.directive';
import { buildShopQueryParams, parseShopFilters } from '../../utils/shop-query.util';

function filtersKey(filters: ShopFilters): string {
  return JSON.stringify(filters);
}

function emptyPagination(limit: number): ShopPagination {
  return { total: 0, page: 1, limit, totalPages: 0 };
}

@Component({
  selector: 'app-shop-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    SearchBar,
    FilterBar,
    Pagination,
    EventShopCard,
    ShopCardSkeleton,
    RevealOnScroll,
    EmptyState,
    ErrorState
  ],
  template: `
    <div class="shop-catalogue">
      <header class="shop-catalogue-hero">
        <div class="mx-auto max-w-7xl px-4 pb-8 pt-6 sm:px-6 sm:pb-10 lg:px-8">
          <a
            [routerLink]="['/shop']"
            [queryParams]="shopQueryParams()"
            class="shop-catalogue-back"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M19 12H5m6-6-6 6 6 6" />
            </svg>
            Volver al shop
          </a>

          <div class="shop-catalogue-heading">
            <div class="shop-catalogue-copy">
              <p class="shop-catalogue-eyebrow">Catálogo MudAndPace</p>
              <h1 class="shop-catalogue-title">Encuentra tu próxima carrera</h1>
              <p class="shop-catalogue-subtitle">
                Carreras, modalidades y salidas reales para planificar tu próxima aventura de montaña.
              </p>
            </div>

            <div class="shop-catalogue-search">
              <span class="shop-catalogue-search-label">¿Qué carrera buscas?</span>
              <app-search-bar
                placeholder="Buscar por nombre de carrera..."
                ariaLabel="Buscar carreras por nombre"
                [value]="store.filters().search ?? ''"
                (searchChange)="onSearch($event)"
              />
            </div>
          </div>
        </div>
      </header>

      <div class="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
        @if (store.catalogueError()) {
          <div class="shop-catalogue-alert" role="alert">
            <span>No se han podido cargar las opciones de filtrado.</span>
            <button type="button" class="shop-catalogue-alert-action" (click)="loadCatalogue()">
              Reintentar
            </button>
          </div>
        }

        <div class="mb-6">
          <app-filter-bar
            [filters]="store.filters()"
            [categories]="store.categories()"
            [hosts]="store.hosts()"
            [locations]="store.locations()"
            [hasActiveFilters]="store.hasActiveFilters()"
            [activeFilterCount]="store.activeFilterCount()"
            [disabled]="store.loading()"
            (filterChange)="onFilterChange($event)"
            (filtersReset)="onFiltersReset()"
          />
        </div>

        <div class="shop-results-toolbar">
          <p class="shop-results-count" aria-live="polite">
            @if (store.loading()) {
              Buscando experiencias…
            } @else {
              <strong>{{ store.pagination().total }}</strong>
              {{ store.pagination().total === 1 ? 'experiencia encontrada' : 'experiencias encontradas' }}
            }
          </p>

          @if (store.hasActiveFilters()) {
            <div class="shop-active-filters" aria-label="Filtros activos">
              @for (filter of activeFilters(); track filter.id) {
                <button
                  type="button"
                  class="shop-active-filter-chip"
                  (click)="onRemoveFilter(filter)"
                  [attr.aria-label]="'Quitar filtro ' + filter.label"
                >
                  <span>{{ filter.label }}</span>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
                  </svg>
                </button>
              }
              <button type="button" class="shop-clear-link" (click)="onFiltersReset()">
                Limpiar filtros
              </button>
            </div>
          }
        </div>

        @if (store.loading()) {
          <p class="sr-only" role="status">Cargando experiencias…</p>
          <app-shop-card-skeleton [count]="6" />
        } @else if (store.error()) {
          <div class="shop-state-wrap">
            <app-error-state [message]="store.error()!" (retry)="reload()" />
          </div>
        } @else if (store.isEmpty()) {
          <div class="shop-empty-state">
            <div class="shop-empty-state-icon" aria-hidden="true">
              <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.6">
                <circle cx="21" cy="21" r="11" />
                <path stroke-linecap="round" d="m30 30 8 8" />
                <path stroke-linecap="round" stroke-linejoin="round" d="m15 26 4-5 3 3 4-6 4 8" />
              </svg>
            </div>
            <app-empty-state
              title="No hay experiencias para estos filtros"
              message="Prueba a cambiar la búsqueda o a quitar algún filtro para descubrir más carreras de montaña."
            >
              <div class="shop-empty-actions">
                @if (store.hasActiveFilters()) {
                  <button type="button" class="button-primary" (click)="onFiltersReset()">
                    Limpiar filtros
                  </button>
                }
                <a [routerLink]="['/shop']" class="shop-empty-secondary">Volver al shop</a>
              </div>
            </app-empty-state>
          </div>
        } @else {
          <div class="shop-catalogue-grid grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            @for (event of store.events(); track event._id) {
              <app-event-shop-card
                [event]="event"
                [queryParams]="shopQueryParams()"
                appRevealOnScroll
              />
            }
          </div>

          @if (store.pagination().totalPages > 1) {
            <div class="shop-pagination mt-10">
              <app-pagination
                [pagination]="store.pagination()"
                (pageChange)="onPageChange($event)"
              />
            </div>
          }
        }
      </div>
    </div>
  `
})
export class ShopList implements OnInit, OnDestroy {
  protected readonly store = inject(ShopStore);
  private readonly shopService = inject(ShopService);
  private readonly seo = inject(SeoService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroy$ = new Subject<void>();
  protected readonly shopQueryParams = computed(() => buildShopQueryParams(this.store.filters()));
  protected readonly activeFilters = computed(() =>
    buildActiveShopFilters(this.store.filters(), {
      categories: this.store.categories(),
      hosts: this.store.hosts(),
      locations: this.store.locations()
    })
  );

  ngOnInit(): void {
    this.seo.setPage({
      title: 'Experiencias de trail running | Mud and Pace',
      description:
        'Explora carreras y experiencias de trail running por distancia, dificultad, ubicación y organizador.',
      path: '/shop/experiences'
    });

    if (!this.store.catalogueLoaded()) {
      void this.loadCatalogue();
    }

    this.route.queryParams
      .pipe(
        map((params) => parseShopFilters(params)),
        distinctUntilChanged((previous, current) => filtersKey(previous) === filtersKey(current)),
        tap((filters) => {
          this.store.setFilters(filters);
          this.store.setLoading(true);
          this.store.setError(null);
        }),
        switchMap((filters) =>
          this.shopService.listExperiences(filters).pipe(
            map((response) => ({ ok: true as const, response })),
            catchError(() => of({ ok: false as const, response: null }))
          )
        ),
        takeUntil(this.destroy$)
      )
      .subscribe((outcome) => {
        this.store.setLoading(false);

        if (!outcome.ok || !outcome.response) {
          this.store.setEvents([]);
          this.store.setPagination(emptyPagination(this.store.filters().limit ?? DEFAULT_SHOP_FILTERS.limit!));
          this.store.setError('No se han podido cargar las experiencias. Inténtalo de nuevo.');
          return;
        }

        this.store.setEvents(outcome.response.data);
        this.store.setPagination(outcome.response.pagination);
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  protected async reload(): Promise<void> {
    const filters = this.store.filters();
    this.store.setLoading(true);
    this.store.setError(null);

    try {
      const response = await firstValueFrom(this.shopService.listExperiences(filters));
      this.store.setEvents(response.data);
      this.store.setPagination(response.pagination);
      this.store.setLoading(false);
    } catch {
      this.store.setEvents([]);
      this.store.setPagination(emptyPagination(filters.limit ?? DEFAULT_SHOP_FILTERS.limit!));
      this.store.setError('No se han podido cargar las experiencias. Inténtalo de nuevo.');
    }
  }

  protected onSearch(search: string): void {
    const normalized = search.trim();
    if (normalized === (this.store.filters().search ?? '').trim()) {
      return;
    }
    this.navigate({ search: normalized, page: 1 });
  }

  protected onFilterChange(patch: Partial<ShopFilters>): void {
    this.navigate(patch);
  }

  protected onRemoveFilter(filter: ActiveShopFilter): void {
    this.navigate(filter.patch);
  }

  protected onFiltersReset(): void {
    this.store.resetFilters();
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {},
      replaceUrl: true
    });
  }

  protected onPageChange(page: number): void {
    this.navigate({ page });
  }

  private navigate(patch: Partial<ShopFilters>): void {
    const nextFilters: ShopFilters = { ...this.store.filters(), ...patch };
    this.store.setFilters(nextFilters);

    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: buildShopQueryParams(nextFilters),
      replaceUrl: true
    });
  }

  protected async loadCatalogue(): Promise<void> {
    this.store.setCatalogueLoading(true);
    this.store.setCatalogueError(null);

    try {
      const catalogue = await firstValueFrom(this.shopService.getCatalogue());
      this.store.setCatalogue(catalogue);
    } catch {
      this.store.setCatalogueError('No se ha podido cargar el catálogo.');
    }
  }
}

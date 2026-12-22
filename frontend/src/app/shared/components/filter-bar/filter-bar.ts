import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
  computed,
  effect,
  input,
  output,
  signal
} from '@angular/core';
import { EventCategory, EventHost, EventLocation } from '../../../core/models/event.model';
import {
  DEFAULT_SHOP_FILTERS,
  DEFAULT_SHOP_SORT,
  SHOP_DISTANCE_OPTIONS,
  SHOP_MAX_PRICE,
  SHOP_MIN_PRICE,
  SHOP_PRICE_STEP,
  SHOP_SORT_OPTIONS,
  ShopDistanceSlug,
  ShopFilters,
  ShopSort
} from '../../../core/models/shop.model';
import { countActiveShopFilters } from '../../../core/utils/shop-filter.util';

interface LocationGroup {
  country: string;
  locations: EventLocation[];
}

type ComboboxKind = 'location' | 'host';

function normalizeText(value: string | undefined | null): string {
  return (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function locationInputLabel(location: EventLocation): string {
  const name = location.name?.trim();
  const city = location.city?.trim();
  const country = location.country?.trim();
  const parts = [name];
  if (city && normalizeText(city) !== normalizeText(name)) {
    parts.push(city);
  }
  if (country) {
    parts.push(country);
  }
  return parts.filter(Boolean).join(' · ');
}

function locationSubtitle(location: EventLocation): string {
  const city = location.city?.trim();
  const country = location.country?.trim();
  if (city && country) {
    return `${city} · ${country}`;
  }
  return city || country || 'Destino de montaña';
}

@Component({
  selector: 'app-filter-bar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet],
  template: `
    <div class="shop-filter-shell">
      <div class="shop-mobile-filter lg:hidden">
        <button
          type="button"
          class="shop-mobile-filter-trigger"
          (click)="openMobile()"
          aria-controls="shop-mobile-filters"
          [attr.aria-expanded]="mobileOpen()"
          aria-label="Abrir filtros y ordenación"
          [disabled]="disabled()"
        >
          <span class="shop-mobile-filter-trigger-main">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M7 12h10M10 18h4" />
            </svg>
            <span>Filtros y ordenación</span>
            @if (activeFilterCount() > 0) {
              <span class="shop-mobile-filter-count">{{ activeFilterCount() }}</span>
            }
          </span>
          <span class="shop-mobile-filter-trigger-sort">{{ currentSortLabel() }}</span>
        </button>

        @if (mobileOpen()) {
          <div class="shop-mobile-filter-backdrop" (click)="closeMobile()" aria-hidden="true"></div>
          <section
            #mobilePanel
            id="shop-mobile-filters"
            class="shop-mobile-filter-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="shop-mobile-filters-title"
            tabindex="-1"
            (keydown.escape)="closeMobile()"
          >
            <div class="shop-mobile-filter-head">
              <div>
                <p class="shop-filter-eyebrow">Catálogo MudAndPace</p>
                <h2 id="shop-mobile-filters-title" class="shop-filter-title">Filtros y ordenación</h2>
              </div>
              <button
                type="button"
                class="shop-mobile-filter-close"
                (click)="closeMobile()"
                aria-label="Cerrar filtros"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div class="shop-mobile-filter-body">
              <ng-container
                [ngTemplateOutlet]="filterFields"
                [ngTemplateOutletContext]="{ scope: 'mobile' }"
              ></ng-container>
            </div>

            <div class="shop-mobile-filter-foot">
              <button
                type="button"
                class="shop-mobile-filter-clear"
                (click)="onResetClick()"
                [disabled]="disabled() || !viewHasActiveFilters()"
              >
                Limpiar filtros
              </button>
              <button
                type="button"
                class="shop-mobile-filter-apply"
                (click)="onApplyMobile()"
                [disabled]="disabled()"
              >
                Aplicar filtros
              </button>
            </div>
          </section>
        }
      </div>

      <aside class="shop-filter-panel hidden lg:block" aria-label="Filtros y ordenación del catálogo">
        <ng-container
          [ngTemplateOutlet]="filterFields"
          [ngTemplateOutletContext]="{ scope: 'desktop' }"
        ></ng-container>
      </aside>
    </div>

    <ng-template #filterFields let-scope="scope">
      @if (scope === 'desktop') {
        <div class="shop-filter-head">
          <div>
            <p class="shop-filter-eyebrow">Búsqueda avanzada</p>
            <h2 class="shop-filter-title">Filtra tu próxima carrera</h2>
            <p class="shop-filter-subtitle">
              Encuentra tu modalidad, destino y presupuesto ideal.
            </p>
          </div>
          @if (hasActiveFilters()) {
            <div class="shop-filter-head-actions">
              <span class="shop-filter-count">
                {{ activeFilterCount() }}
                {{ activeFilterCount() === 1 ? 'filtro activo' : 'filtros activos' }}
              </span>
              <button
                type="button"
                class="shop-filter-clear"
                (click)="onResetClick()"
                [disabled]="disabled()"
              >
                Limpiar filtros
              </button>
            </div>
          }
        </div>
      }

      @if (scope === 'mobile') {
        <div class="shop-filter-section shop-mobile-search">
          <label class="shop-filter-label" for="shop-mobile-filter-search">Buscar</label>
          <div class="shop-mobile-search-field">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path stroke-linecap="round" d="m20 20-3.5-3.5" />
            </svg>
            <input
              id="shop-mobile-filter-search"
              type="search"
              [value]="viewFilters().search ?? ''"
              (input)="onMobileSearchInput($event)"
              placeholder="Nombre, destino o modalidad"
              aria-label="Buscar experiencias"
              autocomplete="off"
            />
            @if (viewFilters().search) {
              <button
                type="button"
                class="shop-mobile-search-clear"
                (click)="clearMobileSearch()"
                aria-label="Limpiar búsqueda"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path stroke-linecap="round" d="M6 18 18 6M6 6l12 12" />
                </svg>
              </button>
            }
          </div>
        </div>
      }

      <fieldset class="shop-filter-section" [disabled]="disabled()">
        <legend class="shop-filter-legend">Categoría</legend>
        <div class="shop-chip-group" role="group" aria-label="Filtrar por categoría">
          <button
            type="button"
            class="shop-filter-chip"
            [class.is-active]="!viewFilters().categorySlug"
            [attr.aria-pressed]="!viewFilters().categorySlug"
            (click)="setCategory(null)"
            [disabled]="disabled()"
          >
            <span>Todas</span>
          </button>
          @for (category of categories(); track category._id) {
            <button
              type="button"
              class="shop-filter-chip"
              [class.is-active]="viewFilters().categorySlug === category.slug"
              [attr.aria-pressed]="viewFilters().categorySlug === category.slug"
              (click)="setCategory(category.slug)"
              [disabled]="disabled()"
            >
              @if (viewFilters().categorySlug === category.slug) {
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="m5 13 4 4L19 7" />
                </svg>
              }
              <span>{{ category.name }}</span>
            </button>
          }
        </div>
      </fieldset>

      <fieldset class="shop-filter-section" [disabled]="disabled()">
        <legend class="shop-filter-legend">Distancia</legend>
        <div class="shop-chip-group" role="group" aria-label="Filtrar por distancia">
          <button
            type="button"
            class="shop-filter-chip"
            [class.is-active]="!viewFilters().distanceSlug"
            [attr.aria-pressed]="!viewFilters().distanceSlug"
            (click)="setDistance(null)"
            [disabled]="disabled()"
          >
            <span>Todas</span>
          </button>
          @for (option of distanceOptions; track option.value) {
            <button
              type="button"
              class="shop-filter-chip shop-filter-chip--distance"
              [class.is-active]="viewFilters().distanceSlug === option.value"
              [attr.aria-pressed]="viewFilters().distanceSlug === option.value"
              (click)="setDistance(option.value)"
              [disabled]="disabled()"
              [attr.title]="option.description"
            >
              @if (viewFilters().distanceSlug === option.value) {
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="m5 13 4 4L19 7" />
                </svg>
              }
              <span class="shop-filter-chip-main">{{ option.label }}</span>
              <span class="shop-filter-chip-meta">{{ option.description }}</span>
            </button>
          }
        </div>
      </fieldset>

      <div class="shop-filter-grid">
        <div class="shop-filter-control">
          <label class="shop-filter-label" [attr.for]="'shop-location-search-' + scope">Destino</label>
          <div class="shop-combobox" (focusout)="onLocationFocusOut($event)">
            <div class="shop-combobox-field">
              <svg class="shop-combobox-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M17.657 16.657 13.414 20.9a1.998 1.998 0 0 1-2.827 0l-4.244-4.243a8 8 0 1 1 11.314 0z" />
                <circle cx="12" cy="11" r="3" />
              </svg>
              <input
                type="text"
                class="shop-combobox-input"
                [id]="'shop-location-search-' + scope"
                role="combobox"
                aria-autocomplete="list"
                autocomplete="off"
                [attr.aria-expanded]="locationOpen()"
                [attr.aria-controls]="'shop-location-list-' + scope"
                aria-label="Buscar y filtrar por destino"
                [placeholder]="locationOpen() ? 'Buscar destino, ciudad o país' : 'Todos los destinos'"
                [value]="locationInputValue()"
                [disabled]="disabled()"
                (focus)="onLocationFocus()"
                (click)="onLocationClick()"
                (input)="onLocationInput($event)"
                (keydown)="onLocationKeydown($event, scope)"
              />
              @if (selectedLocation()) {
                <button
                  type="button"
                  class="shop-combobox-clear"
                  (click)="clearLocation($event, scope)"
                  aria-label="Quitar destino"
                  [disabled]="disabled()"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
                  </svg>
                </button>
              }
            </div>

            @if (locationOpen()) {
              <div
                class="shop-combobox-menu"
                role="listbox"
                [id]="'shop-location-list-' + scope"
                aria-label="Destinos disponibles"
              >
                <button
                  type="button"
                  class="shop-combobox-option shop-combobox-option--all"
                  role="option"
                  [class.is-selected]="!viewFilters().locationSlug"
                  [attr.aria-selected]="!viewFilters().locationSlug"
                  (mousedown)="$event.preventDefault()"
                  (click)="selectLocation(null, scope)"
                  (keydown)="onOptionKeydown($event, 'location', scope)"
                >
                  <span>Todos los destinos</span>
                </button>

                @for (group of locationGroups(); track group.country) {
                  <p class="shop-combobox-group">{{ group.country }}</p>
                  @for (location of group.locations; track location._id) {
                    <button
                      type="button"
                      class="shop-combobox-option"
                      role="option"
                      [class.is-selected]="viewFilters().locationSlug === location.slug"
                      [attr.aria-selected]="viewFilters().locationSlug === location.slug"
                      (mousedown)="$event.preventDefault()"
                      (click)="selectLocation(location, scope)"
                      (keydown)="onOptionKeydown($event, 'location', scope)"
                    >
                      <span class="shop-combobox-option-copy">
                        <strong>{{ location.name }}</strong>
                        <small>{{ locationSubtitle(location) }}</small>
                      </span>
                      @if (viewFilters().locationSlug === location.slug) {
                        <svg class="shop-combobox-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
                          <path stroke-linecap="round" stroke-linejoin="round" d="m5 13 4 4L19 7" />
                        </svg>
                      }
                    </button>
                  }
                } @empty {
                  <p class="shop-combobox-empty">No hay destinos que coincidan con la búsqueda.</p>
                }
              </div>
            }
          </div>
        </div>

        <div class="shop-filter-control">
          <label class="shop-filter-label" [attr.for]="'shop-host-search-' + scope">Organizador</label>
          <div class="shop-combobox" (focusout)="onHostFocusOut($event)">
            <div class="shop-combobox-field">
              <svg class="shop-combobox-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM12 14a7 7 0 0 0-7 7h14a7 7 0 0 0-7-7z" />
              </svg>
              <input
                type="text"
                class="shop-combobox-input"
                [id]="'shop-host-search-' + scope"
                role="combobox"
                aria-autocomplete="list"
                autocomplete="off"
                [attr.aria-expanded]="hostOpen()"
                [attr.aria-controls]="'shop-host-list-' + scope"
                aria-label="Buscar y filtrar por organizador"
                [placeholder]="hostOpen() ? 'Buscar organizador' : 'Todos los organizadores'"
                [value]="hostInputValue()"
                [disabled]="disabled()"
                (focus)="onHostFocus()"
                (click)="onHostClick()"
                (input)="onHostInput($event)"
                (keydown)="onHostKeydown($event, scope)"
              />
              @if (selectedHost()) {
                <button
                  type="button"
                  class="shop-combobox-clear"
                  (click)="clearHost($event, scope)"
                  aria-label="Quitar organizador"
                  [disabled]="disabled()"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
                  </svg>
                </button>
              }
            </div>

            @if (hostOpen()) {
              <div
                class="shop-combobox-menu"
                role="listbox"
                [id]="'shop-host-list-' + scope"
                aria-label="Organizadores disponibles"
              >
                <button
                  type="button"
                  class="shop-combobox-option shop-combobox-option--all"
                  role="option"
                  [class.is-selected]="!viewFilters().hostSlug"
                  [attr.aria-selected]="!viewFilters().hostSlug"
                  (mousedown)="$event.preventDefault()"
                  (click)="selectHost(null, scope)"
                  (keydown)="onOptionKeydown($event, 'host', scope)"
                >
                  <span>Todos los organizadores</span>
                </button>

                @for (host of filteredHosts(); track host._id) {
                  <button
                    type="button"
                    class="shop-combobox-option"
                    role="option"
                    [class.is-selected]="viewFilters().hostSlug === host.slug"
                    [attr.aria-selected]="viewFilters().hostSlug === host.slug"
                    (mousedown)="$event.preventDefault()"
                    (click)="selectHost(host, scope)"
                    (keydown)="onOptionKeydown($event, 'host', scope)"
                  >
                    <span class="shop-combobox-option-copy">
                      <strong>{{ host.name }}</strong>
                    </span>
                    @if (viewFilters().hostSlug === host.slug) {
                      <svg class="shop-combobox-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="m5 13 4 4L19 7" />
                      </svg>
                    }
                  </button>
                } @empty {
                  <p class="shop-combobox-empty">No hay organizadores que coincidan con la búsqueda.</p>
                }
              </div>
            }
          </div>
        </div>

        <div class="shop-filter-control shop-price-control">
          <span class="shop-filter-label">Precio</span>
          <div class="shop-price-box">
            <div class="shop-price-values" aria-hidden="true">
              <span class="shop-price-value">
                <small>Desde</small>
                <strong>{{ priceMin() }} €</strong>
              </span>
              <span class="shop-price-value">
                <small>Hasta</small>
                <strong>{{ priceMax() }} €</strong>
              </span>
            </div>
            <div class="shop-price-slider">
              <div class="shop-price-track" aria-hidden="true">
                <div
                  class="shop-price-fill"
                  [style.left.%]="priceLeft()"
                  [style.right.%]="priceRight()"
                ></div>
              </div>
              <input
                type="range"
                class="range-input"
                [min]="minPrice"
                [max]="maxPrice"
                [step]="priceStep"
                [value]="priceMin()"
                [disabled]="disabled()"
                aria-label="Precio mínimo"
                (input)="onPriceMinInput($event)"
                (change)="onPriceMinChange($event)"
              />
              <input
                type="range"
                class="range-input"
                [min]="minPrice"
                [max]="maxPrice"
                [step]="priceStep"
                [value]="priceMax()"
                [disabled]="disabled()"
                aria-label="Precio máximo"
                (input)="onPriceMaxInput($event)"
                (change)="onPriceMaxChange($event)"
              />
            </div>
          </div>
        </div>

        <label class="shop-filter-control">
          <span class="shop-filter-label">Ordenar por</span>
          <select
            class="shop-filter-select shop-filter-sort"
            [value]="viewFilters().sort ?? defaultSort"
            (change)="onSortChange($event)"
            aria-label="Ordenar experiencias"
            [disabled]="disabled()"
          >
            @for (option of sortOptions; track option.value) {
              <option [value]="option.value">{{ option.label }}</option>
            }
          </select>
        </label>
      </div>
    </ng-template>
  `
})
export class FilterBar implements OnDestroy {
  readonly filters = input.required<ShopFilters>();
  readonly categories = input<EventCategory[]>([]);
  readonly hosts = input<EventHost[]>([]);
  readonly locations = input<EventLocation[]>([]);
  readonly hasActiveFilters = input(false);
  readonly activeFilterCount = input(0);
  readonly disabled = input(false);

  readonly filterChange = output<Partial<ShopFilters>>();
  readonly filtersReset = output<void>();

  protected readonly defaultSort = DEFAULT_SHOP_SORT;
  protected readonly locationSubtitle = locationSubtitle;
  protected readonly sortOptions = SHOP_SORT_OPTIONS;
  protected readonly distanceOptions = SHOP_DISTANCE_OPTIONS;
  protected readonly minPrice = SHOP_MIN_PRICE;
  protected readonly maxPrice = SHOP_MAX_PRICE;
  protected readonly priceStep = SHOP_PRICE_STEP;

  protected readonly mobileOpen = signal(false);
  private readonly mobileDraft = signal<ShopFilters | null>(null);

  protected readonly priceMin = signal(SHOP_MIN_PRICE);
  protected readonly priceMax = signal(SHOP_MAX_PRICE);

  protected readonly locationQuery = signal('');
  protected readonly locationOpen = signal(false);
  protected readonly hostQuery = signal('');
  protected readonly hostOpen = signal(false);

  private readonly previousBodyOverflow = { value: '' };
  private previousFocus: HTMLElement | null = null;
  private suppressFocusOpen = false;

  @ViewChild('mobilePanel') private mobilePanel?: ElementRef<HTMLElement>;

  protected readonly viewFilters = computed(() => this.mobileDraft() ?? this.filters());

  protected readonly viewHasActiveFilters = computed(
    () => countActiveShopFilters(this.viewFilters()) > 0
  );

  protected readonly selectedLocation = computed(() => {
    const slug = this.viewFilters().locationSlug;
    return slug ? this.locations().find((location) => location.slug === slug) ?? null : null;
  });

  protected readonly selectedHost = computed(() => {
    const slug = this.viewFilters().hostSlug;
    return slug ? this.hosts().find((host) => host.slug === slug) ?? null : null;
  });

  protected readonly locationInputValue = computed(() =>
    this.locationOpen()
      ? this.locationQuery()
      : this.selectedLocation()
        ? locationInputLabel(this.selectedLocation()!)
        : ''
  );

  protected readonly hostInputValue = computed(() =>
    this.hostOpen() ? this.hostQuery() : this.selectedHost()?.name ?? ''
  );

  protected readonly filteredLocations = computed(() => {
    const query = normalizeText(this.locationQuery());
    const locations = this.locations();
    if (!query) {
      return locations;
    }
    return locations.filter((location) =>
      [location.name, location.city, location.country].some((value) =>
        normalizeText(value).includes(query)
      )
    );
  });

  protected readonly locationGroups = computed<LocationGroup[]>(() => {
    const groups = new Map<string, EventLocation[]>();
    for (const location of this.filteredLocations()) {
      const country = location.country?.trim() || 'Otros destinos';
      const list = groups.get(country) ?? [];
      list.push(location);
      groups.set(country, list);
    }
    return Array.from(groups.entries())
      .sort(([left], [right]) => left.localeCompare(right, 'es'))
      .map(([country, locations]) => ({ country, locations }));
  });

  protected readonly filteredHosts = computed(() => {
    const query = normalizeText(this.hostQuery());
    const hosts = this.hosts();
    if (!query) {
      return hosts;
    }
    return hosts.filter((host) => normalizeText(host.name).includes(query));
  });

  protected readonly currentSortLabel = computed(() => {
    const sort = this.viewFilters().sort ?? DEFAULT_SHOP_SORT;
    return SHOP_SORT_OPTIONS.find((option) => option.value === sort)?.label ?? 'Próximas primero';
  });

  protected readonly priceLeft = computed(() => this.pricePercent(this.priceMin()));
  protected readonly priceRight = computed(() => 100 - this.pricePercent(this.priceMax()));

  private readonly syncPrices = effect(
    () => {
      const filters = this.filters();
      this.priceMin.set(this.clampPrice(filters.minPrice ?? SHOP_MIN_PRICE));
      this.priceMax.set(this.clampPrice(filters.maxPrice ?? SHOP_MAX_PRICE));
    },
    { allowSignalWrites: true }
  );

  ngOnDestroy(): void {
    this.unlockBodyScroll();
  }

  protected openMobile(): void {
    if (this.disabled()) {
      return;
    }
    this.previousFocus = typeof document !== 'undefined'
      ? (document.activeElement as HTMLElement | null)
      : null;
    this.mobileDraft.set({ ...this.filters() });
    this.syncPricesFromFilters(this.filters());
    this.closeComboboxes();
    this.mobileOpen.set(true);
    this.lockBodyScroll();

    setTimeout(() => this.mobilePanel?.nativeElement.focus(), 0);
  }

  protected closeMobile(): void {
    if (!this.mobileOpen()) {
      return;
    }
    this.mobileOpen.set(false);
    this.mobileDraft.set(null);
    this.closeComboboxes();
    this.syncPricesFromFilters(this.filters());
    this.unlockBodyScroll();

    const previous = this.previousFocus;
    this.previousFocus = null;
    setTimeout(() => previous?.focus(), 0);
  }

  protected onApplyMobile(): void {
    const draft = this.mobileDraft();
    if (!draft) {
      return;
    }
    const patch: Partial<ShopFilters> = {
      categorySlug: draft.categorySlug ?? null,
      hostSlug: draft.hostSlug ?? null,
      locationSlug: draft.locationSlug ?? null,
      distanceSlug: draft.distanceSlug ?? null,
      minPrice: draft.minPrice ?? SHOP_MIN_PRICE,
      maxPrice: draft.maxPrice ?? SHOP_MAX_PRICE,
      search: draft.search ?? '',
      sort: draft.sort ?? DEFAULT_SHOP_SORT,
      page: 1
    };
    this.closeMobile();
    this.filterChange.emit(patch);
  }

  protected onResetClick(): void {
    const draft = this.mobileDraft();
    if (draft) {
      this.mobileDraft.set({ ...DEFAULT_SHOP_FILTERS });
      this.priceMin.set(SHOP_MIN_PRICE);
      this.priceMax.set(SHOP_MAX_PRICE);
      this.closeComboboxes();
      return;
    }
    this.filtersReset.emit();
  }

  protected onMobileSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.mobileDraft.update((draft) => (draft ? { ...draft, search: value } : draft));
  }

  protected clearMobileSearch(): void {
    this.mobileDraft.update((draft) => (draft ? { ...draft, search: '' } : draft));
  }

  protected setCategory(slug: string | null): void {
    this.applyPatch({ categorySlug: slug });
  }

  protected setDistance(slug: ShopDistanceSlug | null): void {
    this.applyPatch({ distanceSlug: slug });
  }

  protected onSortChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value as ShopSort;
    this.applyPatch({ sort: value });
  }

  protected onPriceMinInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const value = Math.min(this.clampPrice(Number(input.value)), this.priceMax());
    input.value = String(value);
    this.priceMin.set(value);
  }

  protected onPriceMaxInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const value = Math.max(this.clampPrice(Number(input.value)), this.priceMin());
    input.value = String(value);
    this.priceMax.set(value);
  }

  protected onPriceMinChange(event: Event): void {
    const value = Math.min(
      this.clampPrice(Number((event.target as HTMLInputElement).value)),
      this.priceMax()
    );
    this.priceMin.set(value);
    this.applyPatch({ minPrice: value, maxPrice: this.priceMax() });
  }

  protected onPriceMaxChange(event: Event): void {
    const value = Math.max(
      this.clampPrice(Number((event.target as HTMLInputElement).value)),
      this.priceMin()
    );
    this.priceMax.set(value);
    this.applyPatch({ minPrice: this.priceMin(), maxPrice: value });
  }

  protected onLocationFocus(): void {
    if (this.suppressFocusOpen || this.locationOpen()) {
      return;
    }
    this.openLocationCombobox();
  }

  protected onLocationClick(): void {
    if (this.suppressFocusOpen || this.locationOpen()) {
      return;
    }
    this.openLocationCombobox();
  }

  protected onLocationInput(event: Event): void {
    this.locationOpen.set(true);
    this.locationQuery.set((event.target as HTMLInputElement).value);
  }

  protected onLocationFocusOut(event: FocusEvent): void {
    this.handleComboboxFocusOut(event, 'location');
  }

  protected onLocationKeydown(event: KeyboardEvent, scope: string): void {
    if (event.key === 'Escape') {
      this.closeComboboxes();
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!this.locationOpen()) {
        this.openLocationCombobox();
      }
      setTimeout(() => this.focusFirstOption('location', scope), 0);
      return;
    }
    if (event.key === 'Enter' && this.locationOpen()) {
      const matches = this.filteredLocations();
      if (matches.length === 1) {
        event.preventDefault();
        this.selectLocation(matches[0], scope);
      }
    }
  }

  protected selectLocation(location: EventLocation | null, scope: string): void {
    this.applyPatch({ locationSlug: location?.slug ?? null });
    this.locationOpen.set(false);
    this.locationQuery.set('');
    this.focusComboboxInput('location', scope);
  }

  protected clearLocation(event: Event, scope: string): void {
    event.preventDefault();
    event.stopPropagation();
    this.applyPatch({ locationSlug: null });
    this.locationOpen.set(false);
    this.locationQuery.set('');
    this.focusComboboxInput('location', scope);
  }

  protected onHostFocus(): void {
    if (this.suppressFocusOpen || this.hostOpen()) {
      return;
    }
    this.openHostCombobox();
  }

  protected onHostClick(): void {
    if (this.suppressFocusOpen || this.hostOpen()) {
      return;
    }
    this.openHostCombobox();
  }

  protected onHostInput(event: Event): void {
    this.hostOpen.set(true);
    this.hostQuery.set((event.target as HTMLInputElement).value);
  }

  protected onHostFocusOut(event: FocusEvent): void {
    this.handleComboboxFocusOut(event, 'host');
  }

  protected onHostKeydown(event: KeyboardEvent, scope: string): void {
    if (event.key === 'Escape') {
      this.closeComboboxes();
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!this.hostOpen()) {
        this.openHostCombobox();
      }
      setTimeout(() => this.focusFirstOption('host', scope), 0);
      return;
    }
    if (event.key === 'Enter' && this.hostOpen()) {
      const matches = this.filteredHosts();
      if (matches.length === 1) {
        event.preventDefault();
        this.selectHost(matches[0], scope);
      }
    }
  }

  protected selectHost(host: EventHost | null, scope: string): void {
    this.applyPatch({ hostSlug: host?.slug ?? null });
    this.hostOpen.set(false);
    this.hostQuery.set('');
    this.focusComboboxInput('host', scope);
  }

  protected clearHost(event: Event, scope: string): void {
    event.preventDefault();
    event.stopPropagation();
    this.applyPatch({ hostSlug: null });
    this.hostOpen.set(false);
    this.hostQuery.set('');
    this.focusComboboxInput('host', scope);
  }

  protected onOptionKeydown(event: KeyboardEvent, kind: ComboboxKind, scope: string): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.closeComboboxes();
      this.focusComboboxInput(kind, scope);
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') {
      return;
    }
    event.preventDefault();
    const options = this.getOptionButtons(kind, scope);
    const current = options.indexOf(event.currentTarget as HTMLButtonElement);
    if (current === -1) {
      return;
    }
    const delta = event.key === 'ArrowDown' ? 1 : -1;
    const next = (current + delta + options.length) % options.length;
    options[next]?.focus();
  }

  private applyPatch(patch: Partial<ShopFilters>): void {
    const nextPatch: Partial<ShopFilters> = { ...patch, page: 1 };
    const draft = this.mobileDraft();
    if (draft) {
      this.mobileDraft.set({ ...draft, ...nextPatch });
      return;
    }
    this.filterChange.emit(nextPatch);
  }

  private openLocationCombobox(): void {
    this.hostOpen.set(false);
    this.hostQuery.set('');
    this.locationOpen.set(true);
    this.locationQuery.set('');
  }

  private openHostCombobox(): void {
    this.locationOpen.set(false);
    this.locationQuery.set('');
    this.hostOpen.set(true);
    this.hostQuery.set('');
  }

  private closeComboboxes(): void {
    this.locationOpen.set(false);
    this.locationQuery.set('');
    this.hostOpen.set(false);
    this.hostQuery.set('');
  }

  private handleComboboxFocusOut(event: FocusEvent, kind: ComboboxKind): void {
    const wrapper = event.currentTarget as HTMLElement;
    const next = event.relatedTarget as Node | null;
    if (next && wrapper.contains(next)) {
      return;
    }
    setTimeout(() => {
      if (!wrapper.contains(document.activeElement)) {
        if (kind === 'location') {
          this.locationOpen.set(false);
          this.locationQuery.set('');
        } else {
          this.hostOpen.set(false);
          this.hostQuery.set('');
        }
      }
    }, 0);
  }

  private getOptionButtons(kind: ComboboxKind, scope: string): HTMLButtonElement[] {
    if (typeof document === 'undefined') {
      return [];
    }
    const list = document.getElementById(`shop-${kind}-list-${scope}`);
    return Array.from(list?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? []);
  }

  private focusFirstOption(kind: ComboboxKind, scope: string): void {
    this.getOptionButtons(kind, scope)[0]?.focus();
  }

  private focusComboboxInput(kind: ComboboxKind, scope: string): void {
    if (typeof document === 'undefined') {
      return;
    }
    setTimeout(() => {
      const input = document.getElementById(`shop-${kind}-search-${scope}`) as HTMLInputElement | null;
      if (!input) {
        return;
      }
      this.suppressFocusOpen = true;
      input.focus();
      this.suppressFocusOpen = false;
    }, 0);
  }

  private syncPricesFromFilters(filters: ShopFilters): void {
    this.priceMin.set(this.clampPrice(filters.minPrice ?? SHOP_MIN_PRICE));
    this.priceMax.set(this.clampPrice(filters.maxPrice ?? SHOP_MAX_PRICE));
  }

  private clampPrice(value: number): number {
    if (!Number.isFinite(value)) {
      return SHOP_MIN_PRICE;
    }
    return Math.min(SHOP_MAX_PRICE, Math.max(SHOP_MIN_PRICE, Math.round(value)));
  }

  private pricePercent(value: number): number {
    return ((value - SHOP_MIN_PRICE) / (SHOP_MAX_PRICE - SHOP_MIN_PRICE)) * 100;
  }

  private lockBodyScroll(): void {
    if (typeof document === 'undefined') {
      return;
    }
    this.previousBodyOverflow.value = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }

  private unlockBodyScroll(): void {
    if (typeof document === 'undefined') {
      return;
    }
    document.body.style.overflow = this.previousBodyOverflow.value;
  }
}

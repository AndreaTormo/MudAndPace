import { EventCategory, EventHost, EventLocation } from '../models/event.model';
import {
  SHOP_DISTANCE_OPTIONS,
  SHOP_MAX_PRICE,
  SHOP_MIN_PRICE,
  ShopFilters
} from '../models/shop.model';

export type ActiveShopFilterId =
  | 'category'
  | 'host'
  | 'location'
  | 'distance'
  | 'price'
  | 'search';

export interface ActiveShopFilter {
  id: ActiveShopFilterId;
  label: string;
  patch: Partial<ShopFilters>;
}

export interface ShopFilterCatalogue {
  categories: EventCategory[];
  hosts: EventHost[];
  locations: EventLocation[];
}

function slugToLabel(slug: string): string {
  return slug
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function countActiveShopFilters(filters: ShopFilters): number {
  let count = 0;

  if (filters.categorySlug) count += 1;
  if (filters.hostSlug) count += 1;
  if (filters.locationSlug) count += 1;
  if (filters.distanceSlug) count += 1;
  if (
    (filters.minPrice ?? SHOP_MIN_PRICE) > SHOP_MIN_PRICE ||
    (filters.maxPrice ?? SHOP_MAX_PRICE) < SHOP_MAX_PRICE
  ) {
    count += 1;
  }
  if (filters.search?.trim()) count += 1;

  return count;
}

export function buildActiveShopFilters(
  filters: ShopFilters,
  catalogue: ShopFilterCatalogue
): ActiveShopFilter[] {
  const active: ActiveShopFilter[] = [];

  if (filters.categorySlug) {
    const category = catalogue.categories.find((item) => item.slug === filters.categorySlug);
    active.push({
      id: 'category',
      label: category?.name ?? slugToLabel(filters.categorySlug),
      patch: { categorySlug: null, page: 1 }
    });
  }

  if (filters.hostSlug) {
    const host = catalogue.hosts.find((item) => item.slug === filters.hostSlug);
    active.push({
      id: 'host',
      label: host?.name ?? slugToLabel(filters.hostSlug),
      patch: { hostSlug: null, page: 1 }
    });
  }

  if (filters.locationSlug) {
    const location = catalogue.locations.find((item) => item.slug === filters.locationSlug);
    let label: string;
    if (location) {
      const parts = [location.city, location.country].filter(
        (part): part is string => typeof part === 'string' && part.trim() !== ''
      );
      label = parts.length > 0 ? parts.join(', ') : location.name;
    } else {
      label = slugToLabel(filters.locationSlug);
    }
    active.push({
      id: 'location',
      label,
      patch: { locationSlug: null, page: 1 }
    });
  }

  if (filters.distanceSlug) {
    const distance = SHOP_DISTANCE_OPTIONS.find((item) => item.value === filters.distanceSlug);
    active.push({
      id: 'distance',
      label: distance?.label ?? slugToLabel(filters.distanceSlug),
      patch: { distanceSlug: null, page: 1 }
    });
  }

  const minPrice = filters.minPrice ?? SHOP_MIN_PRICE;
  const maxPrice = filters.maxPrice ?? SHOP_MAX_PRICE;
  if (minPrice > SHOP_MIN_PRICE || maxPrice < SHOP_MAX_PRICE) {
    let label: string;
    if (minPrice > SHOP_MIN_PRICE && maxPrice < SHOP_MAX_PRICE) {
      label = `${minPrice}–${maxPrice} €`;
    } else if (minPrice > SHOP_MIN_PRICE) {
      label = `Desde ${minPrice} €`;
    } else {
      label = `Hasta ${maxPrice} €`;
    }
    active.push({
      id: 'price',
      label,
      patch: {
        minPrice: SHOP_MIN_PRICE,
        maxPrice: SHOP_MAX_PRICE,
        page: 1
      }
    });
  }

  const search = filters.search?.trim();
  if (search) {
    active.push({
      id: 'search',
      label: `Búsqueda: “${search}”`,
      patch: { search: '', page: 1 }
    });
  }

  return active;
}

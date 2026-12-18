export type ReferenceKind = 'categories' | 'hosts' | 'locations';
export type ReferenceStatus = 'active' | 'inactive';

export interface ReferenceItem {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  status: ReferenceStatus;
  isActive: boolean;
  city?: string;
  country?: string;
  coordinates?: [number, number] | null;
  contactEmail?: string;
  website?: string;
  created_At?: string;
  updated_at?: string;
}

export interface ReferencePayload {
  name: string;
  slug?: string;
  description?: string;
  imageUrl?: string;
  status?: ReferenceStatus;
  isActive?: boolean;
  city?: string;
  country?: string;
  coordinates?: [number, number] | null;
  contactEmail?: string;
  website?: string;
}

export interface ReferenceDeleteResult {
  mode: 'soft' | 'hard';
  data: ReferenceItem;
}

export const REFERENCE_KIND_LABELS: Record<ReferenceKind, string> = {
  categories: 'Categorías',
  hosts: 'Organizadores',
  locations: 'Ubicaciones'
};

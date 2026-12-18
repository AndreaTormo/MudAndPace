import { EventStatus } from './event.model';
import { RatingSummary } from './rating.model';

export type DepartureStatus = 'scheduled' | 'full' | 'cancelled' | 'completed';

export interface DepartureEventSummary {
  _id?: string;
  name: string;
  slug: string;
  startDate: string;
  endDate: string;
  status: EventStatus;
  isActive: boolean;
}

export interface Departure {
  _id: string;
  eventId: string;
  slug: string;
  startDatetime: string;
  endDatetime: string;
  capacity: number;
  price: number;
  bookedParticipants: number;
  reservedParticipants?: number;
  lastBibNumber?: number;
  spotsLeft: number;
  status: DepartureStatus;
  isActive: boolean;
  deleted_at?: string | null;
  created_At?: string;
  updated_at?: string;
  event?: DepartureEventSummary;
  rating?: RatingSummary;
}

export interface DeparturePayload {
  eventId?: string;
  startDatetime: string;
  endDatetime: string;
  capacity: number;
  price: number;
  bookedParticipants?: number;
  reservedParticipants?: number;
  status?: DepartureStatus;
  isActive?: boolean;
}

export interface DepartureFormValue {
  eventId: string;
  startDatetime: string;
  endDatetime: string;
  capacity: number | null;
  price: number | null;
  bookedParticipants: number | null;
  status: DepartureStatus;
  isActive: boolean;
}

export const DEPARTURE_STATUS_LABELS: Record<DepartureStatus, string> = {
  scheduled: 'Programada',
  full: 'Completa',
  cancelled: 'Cancelada',
  completed: 'Finalizada'
};

export type DepartureUpdatePayload = Partial<DeparturePayload>;

export interface DepartureFilters {
  eventId?: string;
  status?: DepartureStatus;
  isActive?: boolean;
  fromDate?: string;
  toDate?: string;
}

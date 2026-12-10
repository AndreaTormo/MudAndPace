import { PaginationMeta } from './pagination.model';

export type BookingStatus = 'pending_payment' | 'confirmed' | 'expired' | 'cancelled';

export interface ParticipantData {
  firstName: string;
  lastName: string;
  documentId: string;
  birthDate?: string | null;
  email?: string;
  phone?: string;
}

export interface CheckoutParticipant extends ParticipantData {
  departureId: string;
  email: string;
}

export interface BookingUserSummary {
  id: string;
  name: string | null;
  email: string | null;
}

export interface BookingEventSummary {
  id: string;
  name: string;
  slug: string;
}

export interface BookingDepartureSummary {
  id: string;
  slug: string;
  startDatetime: string;
  endDatetime: string;
  price: number;
  status: string;
}

export interface Booking {
  id: string;
  code: string;
  seatIndex: number;
  bibNumber: number | null;
  participant: ParticipantData | null;
  amount: number;
  currency: string;
  status: BookingStatus;
  variantName: string | null;
  expiresAt: string | null;
  confirmedAt: string | null;
  expiredAt: string | null;
  cancelledAt: string | null;
  created_At: string;
  orderId: string;
  orderStatus: string | null;
  paymentId: string | null;
  paymentStatus: string | null;
  paymentMethod: string | null;
  user: BookingUserSummary;
  event: BookingEventSummary | null;
  departure: BookingDepartureSummary | null;
}

export interface CheckoutPaymentSummary {
  id: string;
  orderId: string;
  amount: number;
  currency: string;
  method: string;
  provider: string;
  status: string;
  paidAt?: string | null;
}

export interface CheckoutOrderSummary {
  id: string;
  amount: number;
  currency: string;
  status: string;
}

export interface CheckoutTicketSummary {
  id: string;
  code: string;
  seatIndex: number;
  bibNumber: number | null;
  participant: ParticipantData | null;
  amount: number;
  status: BookingStatus;
  expiresAt: string | null;
  confirmedAt?: string | null;
}

export interface CheckoutResult {
  order: CheckoutOrderSummary;
  payment: CheckoutPaymentSummary;
  tickets: CheckoutTicketSummary[];
  bookings: CheckoutTicketSummary[];
  expiresAt: string;
}

export interface PaymentConfirmResult {
  payment: CheckoutPaymentSummary;
  order: CheckoutOrderSummary | null;
  tickets: CheckoutTicketSummary[];
  bookings: CheckoutTicketSummary[];
  idempotent: boolean;
}

export interface StripeIntentResult {
  clientSecret: string;
  paymentIntentId: string;
  paymentId: string;
  orderId: string;
  amount: number;
  currency: string;
  status: string;
}

export interface BookingListParams {
  page: number;
  pageSize: number;
  status?: string;
  search?: string;
  sort?: 'asc' | 'desc';
}

export interface BookingListResult {
  data: Booking[];
  pagination: PaginationMeta;
}

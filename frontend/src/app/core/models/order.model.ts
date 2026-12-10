import { PaginationMeta } from './pagination.model';
import type { ParticipantData } from './booking.model';

export type AdminTab = 'orders' | 'tickets' | 'payments' | 'bookings';

export type OrderStatus = 'paid' | 'pending' | 'cancelled' | 'failed';
export type TicketStatus = 'pending_payment' | 'confirmed' | 'expired' | 'cancelled';
export type PaymentStatus = 'paid' | 'pending' | 'failed' | 'cancelled';

export interface AdminOrderUser {
  id: string;
  name: string;
  email: string;
}

export interface Order {
  _id: string;
  user: AdminOrderUser;
  products: string[];
  total: number;
  currency: string;
  createdAt: string;
  status: OrderStatus;
}

export interface Ticket {
  _id: string;
  code: string;
  orderId: string;
  bibNumber: number | null;
  participant: ParticipantData | null;
  user: AdminOrderUser;
  product: string;
  createdAt: string;
  status: TicketStatus;
}

export interface Payment {
  _id: string;
  orderId: string;
  method: string;
  provider?: string;
  amount: number;
  currency: string;
  createdAt: string;
  status: PaymentStatus;
}

export interface AdminListParams {
  page: number;
  pageSize: number;
  status?: string;
  method?: string;
  search?: string;
  sort?: 'asc' | 'desc';
}

export interface AdminListResult<T> {
  data: T[];
  pagination: PaginationMeta;
}

export interface AdminSummary {
  totalInvoiced: number;
  orderCount: number;
  ticketsIssued: number;
  pendingPayments: number;
}

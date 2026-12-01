export interface CartDeparture {
  id: string;
  slug: string | null;
  eventName: string | null;
  variantName: string | null;
  startDatetime: string | null;
  endDatetime: string | null;
}

export interface CartItem {
  id: string;
  cart_id: string;
  departure_id: string;
  departure: CartDeparture | null;
  quantity: number;
  stock: number;
  price: number;
  total_price: number;
}

export interface Cart {
  id: string;
  user_id: string;
  version: number;
  total: number;
  total_items: number;
  items: CartItem[];
}

export const EMPTY_CART: Cart = {
  id: '',
  user_id: '',
  version: 0,
  total: 0,
  total_items: 0,
  items: []
};

export type OrderStatus = 'Pending' | 'Confirmed' | 'Baking' | 'Delivering' | 'Completed' | 'Cancelled';
export type PaymentMethod = 'Cash' | 'BankTransfer';
export type PaymentStatus = 'Unpaid' | 'Paid' | 'Refunded';

export interface OrderSummary {
  id: string;
  orderCode: string;
  status: OrderStatus;
  recipientName: string;
  recipientPhone?: string;
  deliveryDate: string;
  deliveryTimeSlot: string | null;
  totalAmount: number;
  paymentMethod?: PaymentMethod;
  paymentStatus: PaymentStatus;
  createdAt: string;
}

export interface NewOrderItem {
  pastryId: string;
  quantity: number;
  cakeMessage: string | null;
}

export interface NewOrder {
  recipientName: string;
  recipientPhone: string;
  deliveryAddress: string;
  district: string | null;
  deliveryDate: string;
  deliveryTimeSlot: string | null;
  note: string | null;
  paymentMethod: PaymentMethod;
  items: NewOrderItem[];
}

export interface PagedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export const DELIVERY_FEE = 30000;
export const TIME_SLOTS = ['08:00-10:00', '10:00-12:00', '14:00-16:00', '16:00-18:00', '18:00-20:00'];
export const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'Cash', label: 'Cash on delivery' },
  { value: 'BankTransfer', label: 'Bank transfer' },
];

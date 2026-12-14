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
  isCustom?: boolean;
  customPrice?: number | null;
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

/** A custom cake request: the customer describes it, staff set the design, price and final date. */
export interface NewCustomOrder extends Omit<NewOrder, 'items'> {
  description: string;
  /** Optional photo of the cake the customer wants, uploaded first. */
  requestImageUrl?: string | null;
}

export interface OrderItemDetail {
  id: string;
  pastryId: string;
  pastryName: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  cakeMessage: string | null;
}

export interface OrderDetail extends Omit<NewOrder, 'items'> {
  id: string;
  orderCode: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  subtotal: number;
  deliveryFee: number;
  discountAmount: number;
  totalAmount: number;
  createdAt: string;
  items: OrderItemDetail[];
  isCustom: boolean;
  customRequest: string | null;
  customDesign: string | null;
  customImageUrl: string | null;
  customPrice: number | null;
  customRequestImageUrl: string | null;
}

export interface OrderUpdate extends NewOrder {
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  customDesign?: string | null;
  customImageUrl?: string | null;
  customPrice?: number | null;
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

export const ORDER_STATUS_FLOW: Record<OrderStatus, OrderStatus[]> = {
  Pending: ['Confirmed', 'Cancelled'],
  Confirmed: ['Baking', 'Cancelled'],
  Baking: ['Delivering', 'Cancelled'],
  Delivering: ['Completed', 'Cancelled'],
  Completed: [],
  Cancelled: [],
};

export const PAYMENT_STATUSES: PaymentStatus[] = ['Unpaid', 'Paid', 'Refunded'];

export function isClosed(status: OrderStatus): boolean {
  return status === 'Completed' || status === 'Cancelled';
}

export function toSummary(order: OrderDetail): OrderSummary {
  return {
    id: order.id,
    orderCode: order.orderCode,
    status: order.status,
    recipientName: order.recipientName,
    recipientPhone: order.recipientPhone,
    deliveryDate: order.deliveryDate,
    deliveryTimeSlot: order.deliveryTimeSlot,
    totalAmount: order.totalAmount,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    createdAt: order.createdAt,
    isCustom: order.isCustom,
    customPrice: order.customPrice,
  };
}

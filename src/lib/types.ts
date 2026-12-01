export type Role = "admin" | "chef" | "receptionist";
export type PaymentMethod = "cash" | "online";
export type PaymentStatus = "pending" | "paid";
export type KitchenStatus = "new" | "preparing" | "ready" | "collected";

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  is_veg: boolean;
  image_url: string | null;
  is_available: boolean;
  sort_order: number;
}

export type MenuInput = Omit<MenuItem, "id" | "sort_order"> & {
  id?: string;
  sort_order?: number;
};

export interface OrderLine {
  id: string;
  name: string;
  price: number;
  qty: number;
  is_veg: boolean;
}

export interface Order {
  id: string;
  order_number: number;
  customer_name: string;
  customer_phone: string;
  table_label: string | null;
  notes: string | null;
  items: OrderLine[];
  subtotal: number;
  tax: number;
  total_amount: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  kitchen_status: KitchenStatus;
  created_at: string;
  accepted_at: string | null;
  ready_at: string | null;
  collected_at: string | null;
  paid_at: string | null;
}

export interface PlaceOrderInput {
  customerName: string;
  customerPhone: string;
  paymentMethod: PaymentMethod;
  lines: { id: string; qty: number }[];
  tableLabel?: string | null;
  notes?: string | null;
}

export interface StaffSession {
  userId: string;
  email: string;
  role: Role;
  fullName: string;
}

export interface OrderEvent {
  type: "INSERT" | "UPDATE" | "DELETE";
  order: Order;
}

export type Unsubscribe = () => void;

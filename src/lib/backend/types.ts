import type {
  KitchenStatus,
  MenuInput,
  MenuItem,
  Order,
  OrderEvent,
  PlaceOrderInput,
  StaffSession,
  Unsubscribe,
} from "../types";

/**
 * Everything the UI needs from a data source. Two implementations exist:
 *  - supabase.ts → PostgreSQL + Auth + Realtime (production)
 *  - demo.ts     → localStorage + BroadcastChannel (offline preview, no keys needed)
 */
export interface Backend {
  mode: "supabase" | "demo";

  // Menu
  getMenu(): Promise<MenuItem[]>;
  subscribeMenu(onChange: () => void): Unsubscribe;
  saveMenuItem(input: MenuInput): Promise<MenuItem>;

  // Diner
  placeOrder(input: PlaceOrderInput): Promise<Order>;
  getOrder(id: string): Promise<Order | null>;
  confirmOnlinePayment(id: string): Promise<Order>;
  subscribeOrder(id: string, onChange: (order: Order) => void): Unsubscribe;

  // Staff
  listOrders(): Promise<Order[]>;
  subscribeOrders(onEvent: (event: OrderEvent) => void): Unsubscribe;
  setKitchenStatus(id: string, status: KitchenStatus): Promise<Order>;
  markPaid(id: string): Promise<Order>;

  // Staff auth
  getStaffSession(): Promise<StaffSession | null>;
  signIn(email: string, password: string): Promise<StaffSession>;
  signOut(): Promise<void>;
}

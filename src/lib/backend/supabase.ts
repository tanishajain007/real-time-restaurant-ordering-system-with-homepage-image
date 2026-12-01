import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { config } from "../config";
import type { KitchenStatus, MenuInput, MenuItem, Order, OrderEvent, PlaceOrderInput, Role, StaffSession } from "../types";
import type { Backend } from "./types";

let client: SupabaseClient | null = null;

function sb(): SupabaseClient {
  client ??= createClient(config.supabaseUrl, config.supabaseAnonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });
  return client;
}

function toOrder(row: unknown): Order {
  const r = row as Order;
  return {
    ...r,
    order_number: Number(r.order_number),
    subtotal: Number(r.subtotal),
    tax: Number(r.tax),
    total_amount: Number(r.total_amount),
    items: (r.items ?? []).map((l) => ({ ...l, price: Number(l.price), qty: Number(l.qty) })),
  };
}

function toMenuItem(row: unknown): MenuItem {
  const r = row as MenuItem;
  return { ...r, price: Number(r.price) };
}

/** Diners use a private anonymous Supabase session so RLS only exposes their own orders. */
async function ensureGuestSession() {
  const { data } = await sb().auth.getSession();
  if (data.session) return;
  const { error } = await sb().auth.signInAnonymously();
  if (error) {
    throw new Error(
      `Could not start a guest session — enable "Anonymous sign-ins" under Authentication → Providers in Supabase. (${error.message})`,
    );
  }
}

async function loadStaff(userId: string, email: string): Promise<StaffSession | null> {
  const { data, error } = await sb().from("staff_roles").select("role, full_name").eq("user_id", userId).maybeSingle();
  if (error || !data) return null;
  return { userId, email, role: data.role as Role, fullName: (data.full_name as string) || email };
}

async function updateOrder(id: string, patch: Record<string, unknown>): Promise<Order> {
  const { data, error } = await sb().from("orders").update(patch).eq("id", id).select().single();
  if (error) throw new Error(error.message);
  return toOrder(data);
}

export const supabaseBackend: Backend = {
  mode: "supabase",

  async getMenu() {
    const { data, error } = await sb().from("menu_items").select("*").order("sort_order", { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []).map(toMenuItem);
  },

  subscribeMenu(onChange) {
    const channel = sb()
      .channel(`menu-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "menu_items" }, () => onChange())
      .subscribe();
    return () => {
      void sb().removeChannel(channel);
    };
  },

  async saveMenuItem(input: MenuInput) {
    const payload = {
      name: input.name.trim(),
      description: input.description.trim(),
      price: input.price,
      category: input.category.trim(),
      is_veg: input.is_veg,
      image_url: input.image_url?.trim() || null,
      is_available: input.is_available,
    };
    if (input.id) {
      const { data, error } = await sb().from("menu_items").update(payload).eq("id", input.id).select().single();
      if (error) throw new Error(error.message);
      return toMenuItem(data);
    }
    const { data: last } = await sb().from("menu_items").select("sort_order").order("sort_order", { ascending: false }).limit(1);
    const nextSort = ((last?.[0]?.sort_order as number | undefined) ?? 0) + 10;
    const { data, error } = await sb().from("menu_items").insert({ ...payload, sort_order: nextSort }).select().single();
    if (error) throw new Error(error.message);
    return toMenuItem(data);
  },

  async placeOrder(input: PlaceOrderInput) {
    await ensureGuestSession();
    const { data, error } = await sb().rpc("place_order", {
      p_customer_name: input.customerName,
      p_customer_phone: input.customerPhone,
      p_payment_method: input.paymentMethod,
      p_items: input.lines,
      p_table_label: input.tableLabel ?? null,
      p_notes: input.notes ?? null,
    });
    if (error) throw new Error(error.message);
    return toOrder(data);
  },

  async getOrder(id) {
    await ensureGuestSession();
    const { data, error } = await sb().from("orders").select("*").eq("id", id).maybeSingle();
    if (error) throw new Error(error.message);
    return data ? toOrder(data) : null;
  },

  async confirmOnlinePayment(id) {
    const { data, error } = await sb().rpc("confirm_online_payment", { p_order_id: id });
    if (error) throw new Error(error.message);
    return toOrder(data);
  },

  subscribeOrder(id, onChange) {
    const channel = sb()
      .channel(`order-${id}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "orders", filter: `id=eq.${id}` },
        (payload) => onChange(toOrder(payload.new)),
      )
      .subscribe();
    return () => {
      void sb().removeChannel(channel);
    };
  },

  async listOrders() {
    const { data, error } = await sb().from("orders").select("*").order("created_at", { ascending: false }).limit(500);
    if (error) throw new Error(error.message);
    return (data ?? []).map(toOrder);
  },

  subscribeOrders(onEvent: (event: OrderEvent) => void) {
    const channel = sb()
      .channel(`orders-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, (payload) => {
        const type = payload.eventType as OrderEvent["type"];
        const row = type === "DELETE" ? payload.old : payload.new;
        if (row && (row as { id?: string }).id) onEvent({ type, order: toOrder(row) });
      })
      .subscribe();
    return () => {
      void sb().removeChannel(channel);
    };
  },

  setKitchenStatus(id: string, status: KitchenStatus) {
    return updateOrder(id, { kitchen_status: status });
  },

  markPaid(id) {
    return updateOrder(id, { payment_status: "paid" });
  },

  async getStaffSession() {
    const { data } = await sb().auth.getSession();
    const user = data.session?.user;
    if (!user || user.is_anonymous) return null;
    return loadStaff(user.id, user.email ?? "");
  },

  async signIn(email, password) {
    const { data, error } = await sb().auth.signInWithPassword({ email, password });
    if (error || !data.user) throw new Error(error?.message ?? "Sign-in failed");
    const staff = await loadStaff(data.user.id, data.user.email ?? email);
    if (!staff) {
      await sb().auth.signOut();
      throw new Error("This account has no staff role yet. Ask an admin to add it to staff_roles.");
    }
    return staff;
  },

  async signOut() {
    await sb().auth.signOut();
  },
};

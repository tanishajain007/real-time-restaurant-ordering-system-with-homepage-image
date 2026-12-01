// Values come from `.env` (see `.env.example`). Next.js inlines them at build time
// through the `env` block in next.config.ts, so the literal `process.env.X` form is required.

const restaurantName = process.env.VITE_RESTAURANT_NAME || "Ember & Elaichi";

export const config = {
  restaurantName,
  supabaseUrl: process.env.VITE_SUPABASE_URL || "",
  supabaseAnonKey: process.env.VITE_SUPABASE_ANON_KEY || "",
  upiId: process.env.VITE_UPI_ID || "emberelaichi@upi",
  upiPayeeName: process.env.VITE_UPI_PAYEE_NAME || restaurantName,
  taxRate: 0.05,
  taxLabel: "GST (5%)",
  pickupPoint: "Self-Service Corner",
};

export const isSupabaseConfigured = Boolean(config.supabaseUrl && config.supabaseAnonKey);

export const ROLE_HOME: Record<"admin" | "chef" | "receptionist", string> = {
  admin: "/staff/admin",
  chef: "/staff/chef",
  receptionist: "/staff/receptionist",
};

export const ROLE_LABEL: Record<"admin" | "chef" | "receptionist", string> = {
  admin: "Admin",
  chef: "Chef · Kitchen",
  receptionist: "Receptionist · Counter",
};

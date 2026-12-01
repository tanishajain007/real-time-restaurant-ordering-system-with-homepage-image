import type { NextConfig } from "next";

/**
 * These VITE_* keys are intentionally exposed to the browser by this project.
 * Only use public Supabase URL/anon key and non-secret restaurant settings here.
 */
const nextConfig: NextConfig = {
  env: {
    VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL ?? "",
    VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY ?? "",
    VITE_UPI_ID: process.env.VITE_UPI_ID ?? "",
    VITE_UPI_PAYEE_NAME: process.env.VITE_UPI_PAYEE_NAME ?? "",
    VITE_RESTAURANT_NAME: process.env.VITE_RESTAURANT_NAME ?? "",
  },
  allowedDevOrigins: ["192.168.1.10"],
};

export default nextConfig;

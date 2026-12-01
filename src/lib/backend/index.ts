import { isSupabaseConfigured } from "../config";
import { demoBackend } from "./demo";
import { supabaseBackend } from "./supabase";
import type { Backend } from "./types";

/** Supabase when VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are set, otherwise offline demo. */
export function getBackend(): Backend {
  return isSupabaseConfigured ? supabaseBackend : demoBackend;
}

export type { Backend } from "./types";

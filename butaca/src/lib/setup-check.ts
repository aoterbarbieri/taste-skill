import "server-only";
import { createClient } from "@supabase/supabase-js";
import { isSupabaseConfigured, publicEnv } from "@/lib/env";

// ¿Se ha ejecutado supabase/instalar.sql en la base de datos? (comprueba que existan las tablas)
export async function isDatabaseInstalled(): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  const client = createClient(publicEnv.supabaseUrl, publicEnv.supabaseAnonKey, { auth: { persistSession: false } });
  const { error } = await client.from("rating_categories").select("key", { head: true, count: "exact" });
  return !error;
}

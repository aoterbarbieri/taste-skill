import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { publicEnv } from "@/lib/env";

// Cliente con la clave secreta: ignora RLS. Solo para tareas de servidor que escriben el catálogo
// (importar películas de TMDB, premios de Wikidata, registro de sincronizaciones). Nunca para datos de usuario.
let adminClient: ReturnType<typeof createClient<Database>> | null = null;

export function getAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!publicEnv.supabaseUrl || !key) {
    throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY: no se puede escribir el catálogo.");
  }
  adminClient ??= createClient<Database>(publicEnv.supabaseUrl, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return adminClient;
}

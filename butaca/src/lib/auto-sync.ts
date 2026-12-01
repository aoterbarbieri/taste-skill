import "server-only";
import { after } from "next/server";
import { isServiceRoleConfigured, isTmdbConfigured } from "@/lib/env";
import { shouldAutoSync, syncListings } from "@/lib/catalog";

// Programa una sincronización en segundo plano si hace falta. Devuelve true si se ha programado.
export async function scheduleAutoSyncIfNeeded(): Promise<boolean> {
  if (!isTmdbConfigured() || !isServiceRoleConfigured()) return false;
  try {
    if (!(await shouldAutoSync())) return false;
  } catch {
    return false;
  }
  after(async () => {
    try {
      await syncListings();
    } catch (e) {
      console.error("Sincronización automática:", (e as Error).message);
    }
  });
  return true;
}

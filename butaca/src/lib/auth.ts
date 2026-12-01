import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { getSupabase } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import type { Database } from "@/lib/database.types";

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type Viewer = { id: string; email: string | null; profile: Profile };

// Usuario actual con su perfil. Verifica el JWT (getClaims) en lugar de confiar en la cookie.
export const getViewer = cache(async (): Promise<Viewer | null> => {
  if (!isSupabaseConfigured()) return null;
  const supabase = await getSupabase();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", claims.sub).maybeSingle();
  if (!profile) return null;
  return { id: claims.sub, email: (claims.email as string | undefined) ?? null, profile };
});

export async function requireViewer(next?: string): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect(`/entrar${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  return viewer;
}

export async function requireStaff(): Promise<Viewer> {
  const viewer = await requireViewer("/admin");
  if (viewer.profile.is_suspended || !["moderator", "admin"].includes(viewer.profile.role)) {
    redirect("/?aviso=sin-permiso");
  }
  return viewer;
}

export function isStaff(viewer: Viewer | null): boolean {
  return Boolean(viewer && !viewer.profile.is_suspended && ["moderator", "admin"].includes(viewer.profile.role));
}

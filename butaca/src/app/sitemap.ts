import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { publicEnv, isSupabaseConfigured } from "@/lib/env";
import { RANKINGS } from "@/lib/rankings";

export const revalidate = 86400;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = publicEnv.siteUrl;
  const staticRoutes = ["", "/cartelera", "/estrenos", "/rankings", "/cines", "/comunidad", "/fuentes"].map((p) => ({ url: `${base}${p}` }));
  const rankings = RANKINGS.map((r) => ({ url: `${base}/rankings/${r.slug}` }));
  if (!isSupabaseConfigured()) return [...staticRoutes, ...rankings];
  const supabase = createClient(publicEnv.supabaseUrl, publicEnv.supabaseAnonKey);
  const [{ data: movies }, { data: cinemas }] = await Promise.all([
    supabase.from("movies").select("id, updated_at").eq("is_demo", false).order("updated_at", { ascending: false }).limit(20000),
    supabase.from("cinemas").select("slug, updated_at").eq("is_demo", false).limit(5000),
  ]);
  return [
    ...staticRoutes,
    ...rankings,
    ...(movies ?? []).map((m) => ({ url: `${base}/pelicula/${m.id}`, lastModified: m.updated_at })),
    ...(cinemas ?? []).map((c) => ({ url: `${base}/cines/${c.slug}`, lastModified: c.updated_at })),
  ];
}

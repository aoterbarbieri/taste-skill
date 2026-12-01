import { NextResponse, type NextRequest } from "next/server";
import { ensureMovieByTmdbId } from "@/lib/catalog";
import { isServiceRoleConfigured, isTmdbConfigured } from "@/lib/env";
import { getAdminClient } from "@/lib/supabase/admin";

// Abre una película de TMDB: la importa al catálogo (sin duplicados) y redirige a su ficha.
export async function GET(request: NextRequest, { params }: { params: Promise<{ tmdbId: string }> }) {
  const tmdbId = Number((await params).tmdbId);
  if (!Number.isInteger(tmdbId) || tmdbId <= 0) return NextResponse.json({ error: "Id no válido" }, { status: 400 });
  if (!isServiceRoleConfigured()) return NextResponse.json({ error: "Catálogo no configurado" }, { status: 503 });
  try {
    if (!isTmdbConfigured()) {
      const { data } = await getAdminClient().from("movies").select("id").eq("tmdb_id", tmdbId).maybeSingle();
      if (!data) return NextResponse.json({ error: "TMDB no configurado" }, { status: 503 });
      return NextResponse.redirect(new URL(`/pelicula/${data.id}`, request.url));
    }
    const id = await ensureMovieByTmdbId(tmdbId);
    return NextResponse.redirect(new URL(`/pelicula/${id}`, request.url));
  } catch (e) {
    const msg = (e as Error).message;
    const status = /404/.test(msg) ? 404 : 502;
    return NextResponse.json({ error: status === 404 ? "Película no encontrada en TMDB" : "No se pudo obtener la película de TMDB" }, { status });
  }
}

"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSupabase } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { requireStaff } from "@/lib/auth";
import { syncListings, importMovieFromTmdb } from "@/lib/catalog";
import { importAwardsForMovie } from "@/lib/awards/import";
import { isTmdbConfigured } from "@/lib/env";
import { slugify } from "@/lib/tmdb/mappers";
import { cinemaSchema, dbErrorMessage, fieldErrors, splitList, type ActionState } from "@/lib/validation";

type ContentStatus = "published" | "hidden" | "removed";

export async function moderate(formData: FormData) {
  await requireStaff();
  const supabase = await getSupabase();
  const targetType = String(formData.get("targetType")) as "review" | "review_comment" | "cinema_review" | "list";
  const targetId = String(formData.get("targetId"));
  const status = String(formData.get("status")) as ContentStatus;
  const reportId = Number(formData.get("reportId"));
  const note = String(formData.get("note") ?? "") || null;
  const { error } = await supabase.rpc("moderate_content", {
    p_target_type: targetType,
    p_target_id: targetId,
    p_status: status,
    p_note: note ?? undefined,
  });
  if (error) redirect(`/admin/denuncias?error=${encodeURIComponent(dbErrorMessage(error))}`);
  if (reportId) {
    await supabase.rpc("resolve_report", { p_report_id: reportId, p_status: "resolved", p_note: note ?? undefined });
  }
  revalidatePath("/admin/denuncias");
  redirect("/admin/denuncias?hecho=1");
}

export async function dismissReport(formData: FormData) {
  await requireStaff();
  const supabase = await getSupabase();
  const { error } = await supabase.rpc("resolve_report", {
    p_report_id: Number(formData.get("reportId")),
    p_status: "dismissed",
    p_note: String(formData.get("note") ?? "") || undefined,
  });
  if (error) redirect(`/admin/denuncias?error=${encodeURIComponent(dbErrorMessage(error))}`);
  revalidatePath("/admin/denuncias");
  redirect("/admin/denuncias?hecho=1");
}

export async function setSuspended(formData: FormData) {
  await requireStaff();
  const supabase = await getSupabase();
  const { error } = await supabase.rpc("set_user_suspended", {
    p_user: String(formData.get("userId")),
    p_suspended: formData.get("suspended") === "true",
    p_note: String(formData.get("note") ?? "") || undefined,
  });
  const back = String(formData.get("back") ?? "/admin/usuarios");
  if (error) redirect(`${back}?error=${encodeURIComponent(error.message)}`);
  revalidatePath(back);
  redirect(`${back}?hecho=1`);
}

export async function setRole(formData: FormData) {
  await requireStaff();
  const supabase = await getSupabase();
  const { error } = await supabase.rpc("set_user_role", {
    p_user: String(formData.get("userId")),
    p_role: String(formData.get("role")) as "user" | "moderator" | "admin",
  });
  if (error) redirect(`/admin/usuarios?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/admin/usuarios");
  redirect("/admin/usuarios?hecho=1");
}

export async function flagRating(formData: FormData) {
  await requireStaff();
  const supabase = await getSupabase();
  const { error } = await supabase.rpc("set_rating_flag", {
    p_rating_id: Number(formData.get("ratingId")),
    p_flagged: formData.get("flagged") === "true",
  });
  if (error) redirect(`/admin/manipulacion?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/admin/manipulacion");
  redirect("/admin/manipulacion?hecho=1");
}

export async function runSync() {
  await requireStaff();
  if (!isTmdbConfigured()) redirect("/admin/integraciones?error=TMDB%20no%20configurado");
  const report = await syncListings();
  revalidatePath("/", "layout");
  redirect(`/admin/integraciones?sync=${report.status}&items=${report.items}`);
}

export async function reimportMovie(formData: FormData) {
  await requireStaff();
  const movieId = Number(formData.get("movieId"));
  const admin = getAdminClient();
  const { data: movie } = await admin.from("movies").select("id, tmdb_id, wikidata_id, source").eq("id", movieId).maybeSingle();
  if (!movie) redirect("/admin/peliculas?error=Pel%C3%ADcula%20no%20encontrada");
  const what = String(formData.get("what") ?? "tmdb");
  try {
    if (what === "awards") {
      const r = await importAwardsForMovie(movie);
      revalidatePath(`/pelicula/${movieId}`);
      redirect(`/admin/peliculas?q=${movieId}&hecho=${encodeURIComponent(`${r.imported} premios importados de Wikidata`)}`);
    }
    if (movie.source !== "tmdb" || !movie.tmdb_id) redirect("/admin/peliculas?error=Solo%20se%20pueden%20reimportar%20pel%C3%ADculas%20de%20TMDB");
    await importMovieFromTmdb(movie.tmdb_id);
  } catch (e) {
    if (e && typeof e === "object" && "digest" in e) throw e; // redirect()
    redirect(`/admin/peliculas?q=${movieId}&error=${encodeURIComponent((e as Error).message)}`);
  }
  revalidatePath(`/pelicula/${movieId}`);
  redirect(`/admin/peliculas?q=${movieId}&hecho=Datos%20actualizados%20desde%20TMDB`);
}

// Corrección manual de datos (p. ej. calificación por edades o fecha en España mal informadas)
export async function correctMovie(formData: FormData) {
  await requireStaff();
  const movieId = Number(formData.get("movieId"));
  const releaseEs = String(formData.get("releaseDateEs") ?? "");
  const certification = String(formData.get("certificationEs") ?? "").trim();
  const supabase = await getSupabase();
  const { error } = await supabase
    .from("movies")
    .update({
      release_date_es: /^\d{4}-\d{2}-\d{2}$/.test(releaseEs) ? releaseEs : null,
      certification_es: certification || null,
    })
    .eq("id", movieId);
  if (error) redirect(`/admin/peliculas?q=${movieId}&error=${encodeURIComponent(dbErrorMessage(error))}`);
  revalidatePath(`/pelicula/${movieId}`);
  redirect(`/admin/peliculas?q=${movieId}&hecho=Correcci%C3%B3n%20guardada`);
}

export async function saveCinema(_: ActionState, formData: FormData): Promise<ActionState> {
  const viewer = await requireStaff();
  const parsed = cinemaSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const v = parsed.data;
  const supabase = await getSupabase();
  const id = Number(formData.get("cinemaId")) || null;
  const row = {
    name: v.name,
    city: v.city,
    province: v.province,
    address: v.address,
    postal_code: v.postalCode,
    chain: v.chain,
    website: v.website,
    screens_count: v.screensCount,
    accessibility: splitList(v.accessibility),
    services: splitList(v.services),
    technologies: splitList(v.technologies),
    source_url: v.sourceUrl,
    verified_at: new Date().toISOString(),
  };
  if (id) {
    const { error } = await supabase.from("cinemas").update(row).eq("id", id);
    if (error) return { message: dbErrorMessage(error) };
  } else {
    let slug = slugify(`${v.name} ${v.city}`) || `cine-${Date.now()}`;
    const { data: clash } = await supabase.from("cinemas").select("id").eq("slug", slug).maybeSingle();
    if (clash) slug = `${slug}-${Date.now().toString(36)}`;
    const { error } = await supabase
      .from("cinemas")
      .insert({ ...row, slug, source: "manual", is_demo: false, created_by: viewer.id });
    if (error) return { message: dbErrorMessage(error) };
  }
  revalidatePath("/cines");
  redirect("/admin/cines?hecho=1");
}

export async function addScreen(formData: FormData) {
  await requireStaff();
  const cinemaId = Number(formData.get("cinemaId"));
  const name = String(formData.get("name") ?? "").trim();
  const seats = Number(formData.get("seats")) || null;
  const supabase = await getSupabase();
  const { error } = await supabase.from("cinema_screens").insert({
    cinema_id: cinemaId,
    name,
    seats,
    technologies: splitList(String(formData.get("technologies") ?? "")),
  });
  if (error) redirect(`/admin/cines?editar=${cinemaId}&error=${encodeURIComponent(dbErrorMessage(error))}`);
  revalidatePath("/cines");
  redirect(`/admin/cines?editar=${cinemaId}&hecho=1`);
}

// Importación de premios desde CSV con fuente verificable obligatoria por fila.
// Columnas: organismo,categoria,anio,resultado,tmdb_id,candidatos,fuente_url
export async function importAwardsCsv(_: ActionState, formData: FormData): Promise<ActionState> {
  await requireStaff();
  const file = formData.get("csv");
  const text = file instanceof File ? await file.text() : String(formData.get("csvText") ?? "");
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return { message: "El CSV está vacío o solo tiene cabecera." };

  const parseLine = (line: string) => {
    const out: string[] = [];
    let cur = "";
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') quoted = !quoted;
      else if (c === "," && !quoted) {
        out.push(cur);
        cur = "";
      } else cur += c;
    }
    out.push(cur);
    return out.map((s) => s.trim());
  };

  const header = parseLine(lines[0]).map((h) => h.toLowerCase());
  const expected = ["organismo", "categoria", "anio", "resultado", "tmdb_id", "candidatos", "fuente_url"];
  if (expected.some((h, i) => header[i] !== h)) {
    return { message: `Cabecera esperada: ${expected.join(",")}` };
  }

  const admin = getAdminClient();
  const { data: bodies } = await admin.from("award_bodies").select("id, slug");
  const bodyIds = new Map((bodies ?? []).map((b) => [b.slug, b.id]));
  const errors: string[] = [];
  let imported = 0;

  for (const [i, line] of lines.slice(1).entries()) {
    const [body, category, year, result, tmdbId, nominees, sourceUrl] = parseLine(line);
    const row = i + 2;
    const bodyId = bodyIds.get(body);
    if (!bodyId) {
      errors.push(`Fila ${row}: organismo desconocido «${body}»`);
      continue;
    }
    if (!/^https:\/\//.test(sourceUrl ?? "")) {
      errors.push(`Fila ${row}: falta una fuente https verificable`);
      continue;
    }
    if (!["won", "nominated"].includes(result)) {
      errors.push(`Fila ${row}: resultado debe ser won o nominated`);
      continue;
    }
    const y = Number(year);
    if (!Number.isInteger(y) || y < 1927 || y > 2100) {
      errors.push(`Fila ${row}: año no válido`);
      continue;
    }
    try {
      let { data: movie } = await admin.from("movies").select("id").eq("tmdb_id", Number(tmdbId)).maybeSingle();
      if (!movie && isTmdbConfigured()) movie = { id: await importMovieFromTmdb(Number(tmdbId)) };
      if (!movie) {
        errors.push(`Fila ${row}: la película ${tmdbId} no está en el catálogo`);
        continue;
      }
      const { data: cat, error: catErr } = await admin
        .from("award_categories")
        .upsert({ body_id: bodyId, name: category }, { onConflict: "body_id,name" })
        .select("id")
        .single();
      if (catErr || !cat) throw new Error(catErr?.message);
      const { error } = await admin.from("award_nominations").upsert(
        {
          body_id: bodyId,
          category_id: cat.id,
          movie_id: movie.id,
          year: y,
          result: result as "won" | "nominated",
          nominees: nominees || null,
          source: "manual_import",
          source_url: sourceUrl,
        },
        { onConflict: "movie_id,category_id,year" },
      );
      if (error) throw new Error(error.message);
      imported++;
    } catch (e) {
      errors.push(`Fila ${row}: ${(e as Error).message}`);
    }
  }
  revalidatePath("/", "layout");
  return {
    ok: errors.length === 0,
    message: `${imported} filas importadas.${errors.length ? ` ${errors.length} con errores:\n${errors.slice(0, 15).join("\n")}` : ""}`,
  };
}

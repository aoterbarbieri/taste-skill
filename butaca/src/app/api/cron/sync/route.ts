import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { syncListings } from "@/lib/catalog";
import { isServiceRoleConfigured, isTmdbConfigured } from "@/lib/env";

export const maxDuration = 300;

function authorized(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const header = request.headers.get("authorization") ?? "";
  if (!secret) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const given = Buffer.from(header);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

// Llamado por Vercel Cron (ver vercel.json) con "Authorization: Bearer <CRON_SECRET>"
export async function GET(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (!isTmdbConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json({ error: "Faltan TMDB o SUPABASE_SERVICE_ROLE_KEY" }, { status: 503 });
  }
  const report = await syncListings();
  return NextResponse.json(report, { status: report.status === "error" ? 502 : 200 });
}

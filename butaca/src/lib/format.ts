// Formato para España (es-ES). Funciones puras.

const dateFmt = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Madrid" });
const shortDateFmt = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", timeZone: "Europe/Madrid" });
const dateTimeFmt = new Intl.DateTimeFormat("es-ES", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Madrid",
});
const scoreFmt = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const intFmt = new Intl.NumberFormat("es-ES");

function toDate(value: string | Date): Date {
  if (value instanceof Date) return value;
  // Las fechas sin hora se interpretan a mediodía para no cambiar de día por la zona horaria.
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00Z`) : new Date(value);
}

export const formatDate = (value: string | Date | null | undefined) => (value ? dateFmt.format(toDate(value)) : null);
export const formatShortDate = (value: string | Date | null | undefined) =>
  value ? shortDateFmt.format(toDate(value)) : null;
export const formatDateTime = (value: string | Date | null | undefined) =>
  value ? dateTimeFmt.format(toDate(value)) : null;

export function formatScore(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "–";
  const n = typeof value === "string" ? Number(value) : value;
  return Number.isFinite(n) ? scoreFmt.format(n) : "–";
}

export const formatInt = (value: number | null | undefined) => intFmt.format(value ?? 0);

export function formatRuntime(minutes: number | null | undefined): string | null {
  if (!minutes || minutes <= 0) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h} h ${m.toString().padStart(2, "0")} min` : `${m} min`;
}

export function yearOf(...dates: (string | null | undefined)[]): number | null {
  const d = dates.find(Boolean);
  return d ? Number(d.slice(0, 4)) : null;
}

export function relativeTime(value: string | Date): string {
  const diff = (Date.now() - toDate(value).getTime()) / 1000;
  const rtf = new Intl.RelativeTimeFormat("es-ES", { numeric: "auto" });
  if (Math.abs(diff) < 60) return "ahora mismo";
  if (Math.abs(diff) < 3600) return rtf.format(-Math.round(diff / 60), "minute");
  if (Math.abs(diff) < 86400) return rtf.format(-Math.round(diff / 3600), "hour");
  if (Math.abs(diff) < 86400 * 30) return rtf.format(-Math.round(diff / 86400), "day");
  return formatDate(toDate(value)) ?? "";
}

export function plural(n: number, one: string, many: string) {
  return `${formatInt(n)} ${n === 1 ? one : many}`;
}

const languageNames = new Intl.DisplayNames(["es"], { type: "language" });
const regionNames = new Intl.DisplayNames(["es"], { type: "region" });

export function languageName(code: string | null | undefined): string | null {
  if (!code) return null;
  try {
    const name = languageNames.of(code);
    return name ? name.charAt(0).toUpperCase() + name.slice(1) : code;
  } catch {
    return code;
  }
}

export function countryName(code: string): string {
  try {
    return regionNames.of(code) ?? code;
  } catch {
    return code;
  }
}

// Color de la puntuación (0–10) como clase de utilidad
export function scoreTone(value: number | null | undefined): "high" | "mid" | "low" | "none" {
  if (value === null || value === undefined) return "none";
  if (value >= 7) return "high";
  if (value >= 5) return "mid";
  return "low";
}

export function percent(yes: number, total: number): string {
  if (!total) return "–";
  return `${Math.round((yes / total) * 100)} %`;
}

// Proporción de seguridad estadística: límite inferior de Wilson (95 %). Misma fórmula que en SQL.
export function wilsonLowerBound(yes: number, total: number, z = 1.96): number {
  if (total === 0) return 0;
  const p = yes / total;
  const z2 = z * z;
  return (p + z2 / (2 * total) - z * Math.sqrt((p * (1 - p) + z2 / (4 * total)) / total)) / (1 + z2 / total);
}

// Media bayesiana. Misma fórmula que movie_ranking() en SQL.
export function bayesianScore(votes: number, mean: number, globalMean: number, priorWeight: number): number {
  return (votes * mean + priorWeight * globalMean) / (votes + priorWeight);
}

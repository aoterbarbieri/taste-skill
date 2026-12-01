import { z } from "zod";

// Validación compartida por formularios (cliente) y acciones de servidor (autoridad final, junto con la BD).

// Un campo vacío NO es un 0: z.coerce convertiría "" en 0 y guardaría una nota que nadie ha puesto.
const score = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? undefined : v),
  z.coerce
    .number({ message: "Elige una puntuación" })
    .min(0, "Mínimo 0")
    .max(10, "Máximo 10")
    .refine((n) => Number.isInteger(n * 2), "Usa pasos de 0,5"),
);

const optionalScore = z
  .union([z.literal(""), z.null(), score])
  .optional()
  .transform((v) => (v === "" || v === null || v === undefined ? null : v));

const triState = z
  .enum(["yes", "no", ""])
  .optional()
  .transform((v) => (v === "yes" ? true : v === "no" ? false : null));

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres`)
    .optional()
    .transform((v) => (v ? v : null));

export const MOVIE_CATEGORY_KEYS = [
  "story_script",
  "acting",
  "direction",
  "cinematography",
  "music",
  "sound",
  "visual_effects",
  "editing_pacing",
  "originality",
  "characters",
  "ending",
] as const;

export const CINEMA_CATEGORY_KEYS = [
  "image_quality",
  "sound_quality",
  "seat_comfort",
  "cleanliness",
  "climate",
  "legroom",
  "facilities",
  "staff",
  "organization",
  "value",
] as const;

export const movieRatingSchema = z.object({
  movieId: z.coerce.number().int().positive(),
  overall: score,
  scores: z.object(Object.fromEntries(MOVIE_CATEGORY_KEYS.map((k) => [k, optionalScore])) as Record<
    (typeof MOVIE_CATEGORY_KEYS)[number],
    typeof optionalScore
  >),
  liked: triState,
  wouldRecommend: triState,
  worthCinema: triState,
  wouldRewatch: triState,
  lengthFit: z
    .enum(["too_short", "right", "too_long", ""])
    .optional()
    .transform((v) => (v ? v : null)),
  bestAspect: optionalText(500),
  improveAspect: optionalText(500),
  watchedOn: z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || (/^\d{4}-\d{2}-\d{2}$/.test(v) && v <= new Date().toISOString().slice(0, 10)), {
      message: "Fecha no válida o futura",
    }),
  // Crítica opcional en el mismo formulario
  reviewTitle: optionalText(140),
  reviewBody: optionalText(20000),
  hasSpoilers: z
    .string()
    .optional()
    .transform((v) => v === "on" || v === "true"),
});

export type MovieRatingInput = z.infer<typeof movieRatingSchema>;

export const reviewContentSchema = z.object({
  title: z.string().trim().min(3, "El título necesita al menos 3 caracteres").max(140),
  body: z.string().trim().min(20, "La crítica necesita al menos 20 caracteres").max(20000),
});

export const commentSchema = z.object({
  reviewId: z.coerce.number().int().positive(),
  body: z.string().trim().min(1, "Escribe un comentario").max(2000, "Máximo 2000 caracteres"),
});

export const cinemaReviewSchema = z
  .object({
    cinemaId: z.coerce.number().int().positive(),
    kind: z.enum(["establishment", "session"]),
    overall: score,
    scores: z.object(Object.fromEntries(CINEMA_CATEGORY_KEYS.map((k) => [k, optionalScore])) as Record<
      (typeof CINEMA_CATEGORY_KEYS)[number],
      typeof optionalScore
    >),
    screenId: z
      .union([z.literal(""), z.coerce.number().int().positive()])
      .optional()
      .transform((v) => (v ? v : null)),
    visitDate: z
      .string()
      .optional()
      .transform((v) => (v ? v : null)),
    projectionFormat: optionalText(60),
    title: optionalText(140),
    body: optionalText(5000),
  })
  .superRefine((v, ctx) => {
    if (v.kind === "session") {
      if (!v.visitDate || !/^\d{4}-\d{2}-\d{2}$/.test(v.visitDate)) {
        ctx.addIssue({ code: "custom", path: ["visitDate"], message: "Indica la fecha de la visita" });
      } else if (v.visitDate > new Date().toISOString().slice(0, 10)) {
        ctx.addIssue({ code: "custom", path: ["visitDate"], message: "La fecha no puede estar en el futuro" });
      }
    }
  });

export const usernameSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_]{3,24}$/, "De 3 a 24 caracteres: letras sin tilde, números o guion bajo");

export const signUpSchema = z.object({
  email: z.string().trim().toLowerCase().email("Correo no válido"),
  password: z
    .string()
    .min(10, "La contraseña necesita al menos 10 caracteres")
    .max(72, "Máximo 72 caracteres"),
  username: usernameSchema,
  acceptTerms: z.literal("on", { message: "Debes aceptar las normas de la comunidad" }),
  // Campo trampa para bots: debe llegar vacío
  website: z.string().max(0, "Solicitud no válida").optional(),
});

export const signInSchema = z.object({
  email: z.string().trim().toLowerCase().email("Correo no válido"),
  password: z.string().min(1, "Escribe tu contraseña"),
});

export const profileSchema = z.object({
  username: usernameSchema,
  displayName: optionalText(60),
  bio: optionalText(500),
  city: optionalText(80),
});

export const listSchema = z.object({
  title: z.string().trim().min(3, "Mínimo 3 caracteres").max(100),
  description: optionalText(1000),
  isPublic: z
    .string()
    .optional()
    .transform((v) => v === "on"),
  isRanked: z
    .string()
    .optional()
    .transform((v) => v === "on"),
});

export const reportSchema = z.object({
  targetType: z.enum(["review", "review_comment", "profile", "cinema_review", "list", "movie", "cinema"]),
  targetId: z.string().trim().min(1).max(64),
  reason: z.enum(["spam", "offensive", "spoiler", "harassment", "incorrect_info", "manipulation", "other"]),
  details: optionalText(1000),
});

export const cinemaSchema = z.object({
  name: z.string().trim().min(2).max(160),
  city: z.string().trim().min(2).max(80),
  province: optionalText(80),
  address: optionalText(200),
  postalCode: optionalText(10),
  chain: optionalText(80),
  website: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || /^https?:\/\//.test(v), "La web debe empezar por http:// o https://"),
  screensCount: z
    .union([z.literal(""), z.coerce.number().int().min(1).max(60)])
    .optional()
    .transform((v) => (v === "" || v === undefined ? null : v)),
  accessibility: z.string().optional(),
  services: z.string().optional(),
  technologies: z.string().optional(),
  sourceUrl: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || /^https:\/\//.test(v), "La fuente debe ser una URL https://"),
});

export const splitList = (value: string | undefined | null) =>
  (value ?? "")
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 30);

export type FieldErrors = Record<string, string>;

export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export type ActionState = {
  ok?: boolean;
  message?: string;
  errors?: FieldErrors;
};

// Traduce errores de PostgREST/Postgres a mensajes claros
export function dbErrorMessage(error: { code?: string; message?: string } | null | undefined): string {
  if (!error) return "Error desconocido";
  if (error.code === "P0429") return error.message ?? "Has alcanzado el límite. Inténtalo más tarde.";
  if (error.code === "P0001") return error.message ?? "Operación no permitida";
  if (error.code === "23505") return "Ya existe un registro igual.";
  if (error.code === "42501") return "No tienes permiso para hacer esto.";
  if (error.code === "23514") return "Algún dato no cumple las reglas.";
  return "No se pudo completar la operación. Inténtalo de nuevo.";
}

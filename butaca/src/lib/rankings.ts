// Definición de los rankings. Todos se calculan en la base de datos con datos reales de la comunidad.
export type RankingKind = "movie" | "activity" | "worthiness" | "cinema";

export type RankingDef = {
  slug: string;
  title: string;
  description: string;
  kind: RankingKind;
  category?: string;
  days?: number;
  currentYear?: boolean;
  worst?: boolean;
  minVotes?: number;
};

export const RANKINGS: RankingDef[] = [
  { slug: "semana", title: "Mejores de la semana", kind: "movie", days: 7, minVotes: 2, description: "Con las valoraciones publicadas o actualizadas en los últimos 7 días." },
  { slug: "mes", title: "Mejores del mes", kind: "movie", days: 30, minVotes: 3, description: "Con las valoraciones de los últimos 30 días." },
  { slug: "anio", title: "Mejores del año", kind: "movie", currentYear: true, minVotes: 3, description: "Películas estrenadas este año, con todas sus valoraciones." },
  { slug: "historico", title: "Mejor valoradas de siempre", kind: "movie", minVotes: 5, description: "Todas las valoraciones. Exige al menos 5 votos." },
  { slug: "peores", title: "Peor valoradas", kind: "movie", worst: true, minVotes: 5, description: "Las de media ponderada más baja con al menos 5 votos." },
  { slug: "populares", title: "Más populares", kind: "activity", days: 30, description: "Actividad de la comunidad en 30 días: valoraciones, críticas y películas guardadas." },
  { slug: "interpretaciones", title: "Mejores interpretaciones", kind: "movie", category: "acting", minVotes: 3, description: "Según la categoría «Interpretaciones»." },
  { slug: "banda-sonora", title: "Mejores bandas sonoras", kind: "movie", category: "music", minVotes: 3, description: "Según la categoría «Banda sonora»." },
  { slug: "guiones", title: "Mejores guiones", kind: "movie", category: "story_script", minVotes: 3, description: "Según la categoría «Argumento y guion»." },
  { slug: "experiencia-en-sala", title: "Mejores experiencias en sala", kind: "worthiness", description: "Proporción de espectadores que dicen que merece la pena verla en el cine, con el límite inferior de Wilson al 95 %." },
  { slug: "cines", title: "Cines mejor valorados", kind: "cinema", description: "Opiniones sobre el establecimiento (no sobre una sesión concreta). Al menos 2 opiniones." },
];

export const PRIOR_WEIGHT = 10;

export function rankingBySlug(slug: string) {
  return RANKINGS.find((r) => r.slug === slug) ?? null;
}

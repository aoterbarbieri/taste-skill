// URLs de imágenes de TMDB. Se elige el tamaño más cercano por encima del ancho pedido,
// así no hace falta pasar las imágenes por el optimizador (TMDB ya las sirve redimensionadas).

const IMAGE_BASE = "https://image.tmdb.org/t/p/";
const POSTER_SIZES = [92, 154, 185, 342, 500, 780] as const;
const BACKDROP_SIZES = [300, 780, 1280] as const;
const PROFILE_SIZES = [45, 185] as const;

function pick(sizes: readonly number[], width: number) {
  return sizes.find((s) => s >= width) ?? null;
}

export function tmdbImage(path: string | null | undefined, kind: "poster" | "backdrop" | "profile", width: number) {
  if (!path) return null;
  const sizes = kind === "poster" ? POSTER_SIZES : kind === "backdrop" ? BACKDROP_SIZES : PROFILE_SIZES;
  const size = pick(sizes, width);
  return `${IMAGE_BASE}${size ? `w${size}` : kind === "profile" ? "h632" : "original"}${path}`;
}

// Loader para next/image
export function tmdbLoader(kind: "poster" | "backdrop" | "profile") {
  return ({ src, width }: { src: string; width: number }) => tmdbImage(src, kind, width) ?? src;
}

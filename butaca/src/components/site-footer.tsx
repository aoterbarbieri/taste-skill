import Link from "next/link";
import { Container } from "./ui";
import { Wordmark } from "./site-header";

export function SiteFooter() {
  return (
    <footer className="mt-24 bg-surface py-12 text-sm text-ink-soft">
      <Container className="grid gap-10 md:grid-cols-[1.2fr_1fr_1fr]">
        <div className="space-y-3">
          <Wordmark />
          <p className="max-w-sm">
            Críticas, puntuaciones y experiencias en sala escritas por espectadores. Las medias se calculan solo con
            valoraciones de la comunidad.
          </p>
        </div>
        <nav aria-label="Pie de página">
          <ul className="space-y-2">
            <li>
              <Link className="hover:text-ink" href="/fuentes">
                Fuentes de datos y metodología
              </Link>
            </li>
            <li>
              <Link className="hover:text-ink" href="/normas">
                Normas de la comunidad
              </Link>
            </li>
            <li>
              <Link className="hover:text-ink" href="/privacidad">
                Privacidad
              </Link>
            </li>
            <li>
              <Link className="hover:text-ink" href="/rankings">
                Rankings
              </Link>
            </li>
          </ul>
        </nav>
        <div className="space-y-3">
          <a
            href="https://www.themoviedb.org/"
            className="inline-block font-semibold text-ink hover:text-brass"
            rel="noopener"
            target="_blank"
          >
            Datos de películas: The Movie Database (TMDB)
          </a>
          <p className="text-xs">
            Este producto utiliza la API de TMDB, pero no está respaldado ni certificado por TMDB. Premios y
            nominaciones: Wikidata (CC0), con enlace a cada fuente.
          </p>
        </div>
      </Container>
    </footer>
  );
}

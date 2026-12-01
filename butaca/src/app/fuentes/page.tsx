import type { Metadata } from "next";
import { ProsePage } from "@/components/prose-page";
import { PRIOR_WEIGHT } from "@/lib/rankings";

export const metadata: Metadata = { title: "Fuentes de datos y metodología", alternates: { canonical: "/fuentes" } };

export default function SourcesPage() {
  return (
    <ProsePage title="Fuentes y metodología">
      <h2>De dónde salen los datos</h2>
      <ul>
        <li>
          <strong>Películas, carteles, sinopsis, reparto, tráileres, cartelera y próximos estrenos:</strong>{" "}
          <a href="https://www.themoviedb.org/" rel="noopener">The Movie Database (TMDB)</a>, mediante su API oficial. Este
          producto utiliza la API de TMDB, pero no está respaldado ni certificado por TMDB. La cartelera es la de TMDB para
          España; Butaca no tiene todavía horarios de sesiones, y no los inventa.
        </li>
        <li>
          <strong>Premios y nominaciones (Óscar, Globos de Oro, BAFTA, Goya y festivales):</strong>{" "}
          <a href="https://www.wikidata.org/" rel="noopener">Wikidata</a> (dominio público, CC0), consultada por su servicio SPARQL
          público. Cada premio enlaza a la ficha de Wikidata de la que procede. La base de datos oficial de la Academia no ofrece
          una API pública, así que no se extraen datos de ella automáticamente; el equipo puede importar datos verificados a mano
          indicando la URL de la fuente de cada fila.
        </li>
        <li>
          <strong>Cines:</strong> los mantiene el equipo de Butaca con enlace a una fuente verificable (normalmente la web del
          propio cine).
        </li>
        <li>
          <strong>Valoraciones, críticas y opiniones:</strong> las escriben los usuarios. La puntuación de TMDB se muestra
          aparte y nunca se mezcla con la media de Butaca.
        </li>
      </ul>
      <p>Cada dato externo muestra cuándo se actualizó por última vez. Los listados se sincronizan una vez al día.</p>

      <h2 id="metodologia">Cómo se calculan las medias y los rankings</h2>
      <p>
        La <strong>media de Butaca</strong> de una película es la media aritmética de las puntuaciones generales (de 0 a 10)
        de sus espectadores. Cada categoría (guion, fotografía, sonido…) tiene su propia media, con su número de votos, y solo
        cuenta a quien la ha puntuado.
      </p>
      <p>
        Los <strong>rankings</strong> usan una media ponderada bayesiana: puntuación = (v × R + m × C) / (v + m), donde v es
        el número de votos de la película, R su media, C la media de todas las películas del ranking y m = {PRIOR_WEIGHT}. Con
        pocos votos, la puntuación se acerca a la media general; con muchos, a la media real de la película. Además, cada
        ranking exige un mínimo de votos.
      </p>
      <p>
        Las proporciones (por ejemplo, «merece la pena verla en el cine») se ordenan por el límite inferior del intervalo de
        confianza de Wilson al 95 %, que tiene en cuenta el número de respuestas.
      </p>
      <p>
        <strong>La duración no puntúa.</strong> Se muestra como dato y los espectadores pueden indicar si el ritmo y la
        duración encajan con la historia, pero no entra en ninguna media.
      </p>
      <h2>Protección contra manipulación</h2>
      <ul>
        <li>Una sola valoración y una sola crítica por cuenta y película (editables).</li>
        <li>Límites de frecuencia en la base de datos para valoraciones, críticas, comentarios y denuncias.</li>
        <li>Detección de ráfagas de votos de cuentas nuevas; el equipo puede excluir valoraciones de las medias.</li>
        <li>Las cuentas suspendidas dejan de contar en todas las estadísticas.</li>
      </ul>
    </ProsePage>
  );
}

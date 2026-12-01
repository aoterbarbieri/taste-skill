# Butaca

Plataforma de crítica y valoración cinematográfica para España: cartelera real (TMDB), fichas completas de películas, puntuación de 0 a 10 en 12 categorías, críticas con spoilers ocultos, valoración de cines **y de cada sala por separado**, premios con fuente verificable, rankings con media bayesiana, perfiles, listas, recomendaciones, búsqueda y panel de moderación.

## Arquitectura

| Capa | Tecnología |
|---|---|
| Interfaz | Next.js 16 (App Router, Server Components, Server Actions), React 19, TypeScript, Tailwind CSS 4 |
| Datos y autenticación | Supabase: PostgreSQL, Auth (correo y contraseña), Storage (avatares), Row Level Security |
| Catálogo | API de TMDB (solo servidor) → se guarda en PostgreSQL, que actúa como caché duradera y evita duplicados (`tmdb_id` único) |
| Premios | Wikidata (CC0) vía SPARQL + importación CSV con URL de fuente obligatoria por fila |
| Tareas programadas | Vercel Cron → `/api/cron/sync` (diario) |

```
src/
  app/                  Rutas (Inicio, Cartelera, Estrenos, Rankings, Cines, Comunidad, perfil, admin…)
    actions/            Server Actions: auth, valoraciones, social, cines, admin
    api/cron/sync       Sincronización programada con TMDB
  components/           Componentes de interfaz
  lib/
    tmdb/               Cliente TMDB (reintentos, timeouts, caché), mapeo a la BD
    awards/             Premios desde Wikidata
    data/               Consultas tipadas a Supabase
    catalog.ts          Importación y sincronización del catálogo
    validation.ts       Esquemas zod compartidos
supabase/
  migrations/           Esquema, RLS, rankings, datos de referencia, búsqueda
  seed.sql              Datos de DEMOSTRACIÓN (solo local)
tests/
  unit/                 Vitest
  db/security.sql       Pruebas de RLS y restricciones
  e2e/flows.mjs         Flujos completos con Playwright
```

### Base de datos

Tablas principales: `profiles`, `movies`, `genres`, `people`, `movie_credits`, `movie_list_entries`, `rating_categories`, `movie_ratings` + `movie_rating_scores`, `reviews`, `review_votes`, `review_comments`, `cinemas`, `cinema_screens`, `cinema_reviews` + `cinema_review_scores`, `user_movies` (vistas, pendientes, favoritas), `lists` + `list_items`, `follows`, `notifications`, `reports`, `moderation_log`, `award_bodies`, `award_categories`, `award_nominations`, `sync_runs`.

Garantías en la propia base de datos:

- **Una valoración y una crítica por usuario y película** (`UNIQUE`), editables. Una crítica exige puntuación.
- **Cines**: la opinión del establecimiento (una por usuario) es distinta de la de una **visita** (fecha, sala, formato de proyección). Cada sala tiene su propia media (`cinema_screen_stats`).
- **RLS** en todas las tablas; permisos por columna (un usuario no puede cambiarse el rol, ni des-suspenderse, ni excluir votos).
- **Antispam**: límites de frecuencia por disparador (60 valoraciones/h, 10 críticas/h, 20 comentarios/10 min…), campo trampa y tiempo mínimo en el registro, detección de ráfagas de votos desde cuentas nuevas, exclusión de votos por moderación.
- **Premios**: ninguna fila sin `source_url` https.

### Metodología de los rankings

`puntuación = (v·R + m·C) / (v + m)`, con v votos, R media de la película, C media global y m = 10, más un mínimo de votos por ranking. Las proporciones («merece la pena en el cine», críticas «mejor valoradas por los lectores») usan el límite inferior de Wilson al 95 %. **La duración nunca puntúa**: se muestra como dato y se pregunta si el ritmo/duración encajan. Todo está explicado al usuario en `/fuentes`.

## Puesta en marcha en local

Requisitos: Node.js 20+, Docker.

```bash
cd butaca
npm install
npx supabase start          # levanta Postgres, Auth, Storage… en Docker
npx supabase db reset       # aplica migraciones y carga los datos de demostración
cp .env.example .env.local  # y rellena con los valores que imprime `npx supabase status`
npm run dev                 # http://localhost:3000
```

Variables de `.env.local` en local:

```
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<ANON_KEY de supabase status>
SUPABASE_SERVICE_ROLE_KEY=<SERVICE_ROLE_KEY de supabase status>
TMDB_READ_ACCESS_TOKEN=<tu token de TMDB>
CRON_SECRET=<cualquier cadena larga>
```

**Datos de demostración**: películas, cines y usuarios ficticios, marcados como «Demostración» en la interfaz. Cuentas: `demo1@butaca.local` (administración) … `demo8@butaca.local`, contraseña `butaca-demo-2026`. Solo existen en local; en producción (`db push`) no se cargan. `NEXT_PUBLIC_SHOW_DEMO_CONTENT=false` los oculta. En cuanto hay datos reales de TMDB, la cartelera deja de mezclar los de demostración.

**Cargar la cartelera real**: con `TMDB_READ_ACCESS_TOKEN` configurado, entra como administración → Administración → Integraciones → «Sincronizar cartelera ahora», o:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/sync
```

Las fichas que se abren desde la búsqueda se importan solas, y los premios se consultan en Wikidata en segundo plano al abrir cada ficha.

### Clave de TMDB

1. Crea una cuenta en <https://www.themoviedb.org/signup>.
2. Ajustes → API → solicita una clave (uso personal / no comercial, o comercial si procede).
3. Copia el **API Read Access Token** en `TMDB_READ_ACCESS_TOKEN`.

Atribución obligatoria (ya incluida en el pie y en `/fuentes`): «Este producto utiliza la API de TMDB, pero no está respaldado ni certificado por TMDB». **Pendiente**: añadir el logotipo oficial de TMDB desde <https://www.themoviedb.org/about/logos-attribution> en el pie de página (no se ha incluido una copia para no redistribuirlo sin descargarlo de la fuente oficial).

## Pruebas

```bash
npm test                    # unitarias (Vitest)
npm run typecheck
npm run test:db             # RLS y restricciones contra el Postgres local (necesita psql)
npm run test:e2e            # flujos en navegador (con npm run dev y la BD recién reseteada)
```

## Despliegue (Vercel + Supabase)

> **Guía paso a paso sin tecnicismos: [GUIA-PUBLICAR.md](GUIA-PUBLICAR.md).** La base de datos se instala pegando
> `supabase/instalar.sql` (generado con `npm run db:install-sql`) en el SQL Editor de Supabase; la cuenta cuyo correo
> esté en `ADMIN_EMAILS` recibe el rol de administración al entrar, y la cartelera se sincroniza sola la primera vez.

Alternativa con la línea de comandos:

1. Crea un proyecto en <https://supabase.com> (región UE, p. ej. Frankfurt).
2. Aplica el esquema: `npx supabase link --project-ref <ref>` y `npx supabase db push` (no carga los datos de demostración).
3. En Supabase → Authentication:
   - **Site URL**: `https://tu-dominio`; **Redirect URLs**: `https://tu-dominio/auth/confirm`.
   - Activa la **confirmación de correo** y configura un SMTP propio (el de Supabase tiene límites bajos).
   - Plantillas de correo: usa enlaces del tipo `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/bienvenida` (y `type=recovery&next=/ajustes/contrasena` para recuperar contraseña).
4. En Vercel, importa el repositorio con **Root Directory = `butaca`** y define las variables de `.env.example` (`NEXT_PUBLIC_SITE_URL` con tu dominio). `vercel.json` ya programa la sincronización diaria; Vercel envía `CRON_SECRET` automáticamente.
5. Tras el primer despliegue, lanza la sincronización desde el panel o con `curl` y promueve tu cuenta a administración:
   ```sql
   update public.profiles set role = 'admin' where username = 'tu_usuario';
   ```

## Estado y limitaciones conocidas

- **Horarios y sesiones**: no integrados. No existe una API pública y autorizada de horarios para España; hay que contratar un proveedor. Por eso la cartelera no filtra por ciudad (se explica en la propia página) y no se muestran horarios.
- **Directorio de cines**: se gestiona desde el panel de administración con URL de fuente. No se ha importado ningún listado real.
- **Premios**: dependen de la cobertura de Wikidata; lo que falte se puede importar por CSV con fuente.
- **Política de privacidad**: es un borrador técnico pendiente de revisión legal.
- Internacionalización: la región (`NEXT_PUBLIC_DEFAULT_REGION`) y el idioma de TMDB están centralizados; la interfaz está solo en español.

# Cómo publicar Butaca en internet (sin programar)

Al terminar tendrás una dirección web fija, por ejemplo `https://butaca-tuyo.vercel.app`, que podrás abrir desde
cualquier móvil u ordenador. **Solo se hace una vez.** Después, cada mejora que se suba a GitHub aparece en tu web
sola en uno o dos minutos, y la cartelera se actualiza cada día automáticamente.

Todo es gratis y se hace desde el navegador. Tiempo aproximado: 30 minutos.

Ten a mano un bloc de notas para ir copiando 4 datos (los marcamos como 📝).

---

## Paso 1 · Clave de películas (TMDB) — 5 min

1. Entra en <https://www.themoviedb.org/signup>, crea una cuenta y confirma el correo.
2. Arriba a la derecha, tu foto → **Ajustes** → en el menú de la izquierda, **API**.
3. Pulsa **Crear** / **Solicitar una clave de API**, elige **Desarrollador** y acepta las condiciones.
4. Rellena el formulario. Tipo de uso: personal. Descripción: «Web personal de críticas y valoraciones de cine».
5. Cuando aparezca la página de la API, copia el texto largo llamado
   **«Token de acceso de lectura a la API»** (empieza por `eyJ`). 📝 **TOKEN TMDB**

## Paso 2 · Base de datos (Supabase) — 10 min

1. Entra en <https://supabase.com> → **Start your project** → entra con tu cuenta de **GitHub**.
2. **New project**:
   - Name: `butaca`
   - Database Password: pulsa **Generate a password** (no la vas a necesitar, pero guárdala)
   - Region: **Central EU (Frankfurt)**
   - Pulsa **Create new project** y espera 1–2 minutos.
3. En el menú de la izquierda, **SQL Editor** (icono `>_`) → **New query**.
4. Abre en otra pestaña el archivo de instalación:
   <https://github.com/aoterbarbieri/taste-skill/blob/claude/film-review-platform-r9aiyz/butaca/supabase/instalar.sql>
   → botón **Copy raw file** (icono de copiar, arriba a la derecha del archivo).
5. Vuelve a Supabase, pega todo en el editor y pulsa **Run**. Debe decir **Success. No rows returned**.
6. Menú de la izquierda → **Project Settings** (rueda dentada) → **API** (o **Data API** + **API Keys**). Copia:
   - **Project URL** → 📝 **URL SUPABASE**
   - Clave **anon** / **publishable** → 📝 **CLAVE PÚBLICA**
   - Clave **service_role** / **secret** (pulsa *Reveal*) → 📝 **CLAVE SECRETA** — no se la enseñes a nadie.

## Paso 3 · La web (Vercel) — 10 min

1. Entra en <https://vercel.com/signup> → **Continue with GitHub**. Si te pide permisos para ver tus repositorios,
   permite el acceso a `taste-skill`.
2. **Add New… → Project** → junto a `taste-skill` pulsa **Import**.
3. En la pantalla de configuración:
   - **Root Directory**: pulsa **Edit** y elige la carpeta **`butaca`**.
   - Despliega **Environment Variables** y añade estas 6 (nombre a la izquierda, valor a la derecha):

| Nombre | Valor |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | 📝 URL SUPABASE |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 📝 CLAVE PÚBLICA |
| `SUPABASE_SERVICE_ROLE_KEY` | 📝 CLAVE SECRETA |
| `TMDB_READ_ACCESS_TOKEN` | 📝 TOKEN TMDB |
| `ADMIN_EMAILS` | tu correo electrónico (el que usarás para registrarte en Butaca) |
| `CRON_SECRET` | cualquier frase larga inventada, sin espacios, p. ej. `palomitas-de-maiz-2026-xyz` |

4. Pulsa **Deploy** y espera unos 3 minutos. Al terminar verás tu dirección web (algo como `taste-skill-xxxx.vercel.app`).
5. Para que la web siga siempre la versión más nueva: en tu proyecto de Vercel → **Settings** → **Git** →
   **Production Branch** → escribe `claude/film-review-platform-r9aiyz` → **Save**.
6. Todavía en **Settings** → **Environment Variables**, añade una más:
   `NEXT_PUBLIC_SITE_URL` = tu dirección web completa (p. ej. `https://taste-skill-xxxx.vercel.app`).
7. **Deployments** → en el primero de la lista, menú `⋯` → **Redeploy** → **Redeploy**.

(Opcional) En **Settings → Domains** puedes cambiar el nombre a algo como `butaca-cine.vercel.app`, si está libre.

## Paso 4 · Conectar el registro de usuarios — 2 min

En Supabase → **Authentication** → **URL Configuration**:
- **Site URL**: tu dirección web (p. ej. `https://butaca-cine.vercel.app`) → **Save**.
- **Redirect URLs** → **Add URL**: tu dirección + `/auth/confirm`
  (p. ej. `https://butaca-cine.vercel.app/auth/confirm`) → **Save**.

## Paso 5 · Estrenar — 2 min

1. Abre tu web y pulsa **Crear cuenta** con **el mismo correo que pusiste en `ADMIN_EMAILS`**.
2. Abre el correo de confirmación de Supabase y pulsa el enlace.
3. Entra en la web. Ya eres administrador (verás **Administración** en el menú de tu foto).
4. La cartelera de España se carga sola la primera vez que se abre la portada: espera un minuto y recarga.

¡Listo! 🎬

---

## Si algo no va bien

- **La web muestra «Falta terminar la configuración»**: te dice exactamente qué clave falta. Añádela en Vercel →
  Settings → Environment Variables y haz **Redeploy** (paso 3.7).
- **No llega el correo de confirmación**: mira en spam. El servicio de correo gratuito de Supabase envía pocos
  correos por hora; si creas muchas cuentas seguidas, espera un rato.
- **No veo «Administración»**: comprueba que `ADMIN_EMAILS` es exactamente tu correo, haz Redeploy, cierra sesión y
  vuelve a entrar.
- **La cartelera sigue vacía**: Administración → Integraciones. Ahí se ve si falta algo o qué error ha dado TMDB, y
  hay un botón para sincronizar a mano.

## Cuando haya mejoras nuevas

No tienes que hacer nada: Vercel publica cada cambio automáticamente. Solo si una mejora cambia la base de datos,
se te indicará un archivo SQL nuevo para pegar en el SQL Editor de Supabase (como en el paso 2).

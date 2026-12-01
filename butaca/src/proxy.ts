import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Rutas que exigen sesión. La autorización real se repite en cada acción de servidor y en RLS.
const PRIVATE_PREFIXES = ["/ajustes", "/notificaciones", "/admin", "/listas/nueva"];
const PRIVATE_PATTERNS = [/^\/pelicula\/[^/]+\/valorar$/, /^\/cines\/[^/]+\/valorar$/, /^\/listas\/\d+\/editar$/];

export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  // Sin Supabase la web no puede funcionar: se muestra la página de configuración pendiente.
  if (!url || !key) {
    if (request.nextUrl.pathname === "/configuracion") return NextResponse.next();
    const setup = request.nextUrl.clone();
    setup.pathname = "/configuracion";
    setup.search = "";
    return NextResponse.rewrite(setup);
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  // Refresca el token si ha caducado y valida la firma del JWT.
  const { data } = await supabase.auth.getClaims();
  const isSignedIn = Boolean(data?.claims?.sub);

  const { pathname, search } = request.nextUrl;
  const isPrivate =
    PRIVATE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`)) ||
    PRIVATE_PATTERNS.some((re) => re.test(pathname));

  if (isPrivate && !isSignedIn) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/entrar";
    loginUrl.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(loginUrl);
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon|apple-icon|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif)$).*)"],
};

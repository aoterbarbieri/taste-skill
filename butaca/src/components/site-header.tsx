import Link from "next/link";
import { getViewer, isStaff } from "@/lib/auth";
import { getUnreadNotifications } from "@/lib/data/users";
import { signOut } from "@/app/actions/auth";
import { Avatar } from "./poster";
import { BellIcon, SearchIcon } from "./icons";
import { Container, buttonClass } from "./ui";
import { NavLinks, MobileMenu } from "./nav-client";
import { ThemeToggle } from "./theme-toggle";

export const NAV_ITEMS = [
  { href: "/", label: "Inicio" },
  { href: "/cartelera", label: "Cartelera" },
  { href: "/estrenos", label: "Próximos estrenos" },
  { href: "/rankings", label: "Rankings" },
  { href: "/cines", label: "Cines" },
  { href: "/comunidad", label: "Comunidad" },
];

export function Wordmark() {
  return (
    <Link href="/" className="group flex items-center gap-2" aria-label="Butaca, inicio">
      <span aria-hidden className="grid grid-cols-3 gap-[2px]">
        {Array.from({ length: 6 }).map((_, i) => (
          <span key={i} className={`h-[5px] w-[5px] rounded-[1px] ${i === 4 ? "bg-brass" : "bg-ink-faint"}`} />
        ))}
      </span>
      <span className="marquee text-[26px] tracking-[0.06em] text-ink">BUTACA</span>
    </Link>
  );
}

export async function SiteHeader() {
  const viewer = await getViewer();
  const unread = viewer ? await getUnreadNotifications(viewer.id) : 0;
  const items = viewer ? [...NAV_ITEMS, { href: `/u/${viewer.profile.username}`, label: "Mi perfil" }] : NAV_ITEMS;

  return (
    <header className="sticky top-0 z-40 bg-ground/95 backdrop-blur-[2px] supports-[backdrop-filter]:bg-ground/85">
      <Container className="flex h-16 items-center gap-4">
        <MobileMenu
          items={items}
          viewer={viewer ? { username: viewer.profile.username, staff: isStaff(viewer) } : null}
          signOut={signOut}
        />
        <Wordmark />
        <nav aria-label="Principal" className="ml-4 hidden xl:block">
          <NavLinks items={items} />
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <form action="/buscar" role="search" className="relative hidden md:block">
            <label htmlFor="q-header" className="sr-only">
              Buscar películas, personas, cines o usuarios
            </label>
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" width={18} height={18} />
            <input
              id="q-header"
              name="q"
              type="search"
              placeholder="Buscar en Butaca"
              autoComplete="off"
              className="h-10 w-56 rounded-full bg-raised pl-9 pr-4 text-sm text-ink placeholder:text-ink-faint outline-none focus:ring-1 focus:ring-brass lg:w-64"
            />
          </form>
          <Link
            href="/buscar"
            className="flex h-10 w-10 items-center justify-center rounded-full text-ink-soft hover:bg-raised hover:text-ink md:hidden"
            aria-label="Buscar"
          >
            <SearchIcon />
          </Link>
          <ThemeToggle />
          {viewer ? (
            <>
              <Link
                href="/notificaciones"
                className="relative flex h-10 w-10 items-center justify-center rounded-full text-ink-soft hover:bg-raised hover:text-ink"
                aria-label={unread ? `Notificaciones: ${unread} sin leer` : "Notificaciones"}
              >
                <BellIcon />
                {unread ? (
                  <span className="tabular absolute right-1 top-1 min-w-4 rounded-full bg-brass px-1 text-center text-[10px] font-bold leading-4 text-on-brass">
                    {unread > 9 ? "9+" : unread}
                  </span>
                ) : null}
              </Link>
              <details className="relative">
                <summary
                  className="flex cursor-pointer list-none items-center rounded-full [&::-webkit-details-marker]:hidden"
                  aria-label="Menú de usuario"
                >
                  <Avatar url={viewer.profile.avatar_url} name={viewer.profile.username} size={36} />
                </summary>
                <div className="absolute right-0 mt-2 w-56 rounded-[var(--radius-card)] bg-raised p-2 text-sm">
                  <p className="truncate px-3 py-2 text-ink-faint">@{viewer.profile.username}</p>
                  <Link className="block rounded px-3 py-2 text-ink hover:bg-field" href={`/u/${viewer.profile.username}`}>
                    Mi perfil
                  </Link>
                  <Link className="block rounded px-3 py-2 text-ink hover:bg-field" href="/listas/nueva">
                    Nueva lista
                  </Link>
                  <Link className="block rounded px-3 py-2 text-ink hover:bg-field" href="/ajustes">
                    Ajustes
                  </Link>
                  {isStaff(viewer) ? (
                    <Link className="block rounded px-3 py-2 text-brass hover:bg-field" href="/admin">
                      Administración
                    </Link>
                  ) : null}
                  <form action={signOut}>
                    <button type="submit" className="w-full rounded px-3 py-2 text-left text-ink-soft hover:bg-field hover:text-ink">
                      Cerrar sesión
                    </button>
                  </form>
                </div>
              </details>
            </>
          ) : (
            <>
              <Link href="/entrar" className={buttonClass("ghost", "max-sm:hidden")}>
                Entrar
              </Link>
              <Link href="/registro" className={buttonClass("primary", "min-h-10 whitespace-nowrap px-3 sm:px-4")}>
                Crear cuenta
              </Link>
            </>
          )}
        </div>
      </Container>
    </header>
  );
}

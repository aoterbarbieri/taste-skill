"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CloseIcon, MenuIcon, SearchIcon } from "./icons";
import { cx } from "./ui";

type Item = { href: string; label: string };

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function NavLinks({ items }: { items: Item[] }) {
  const pathname = usePathname();
  return (
    <ul className="flex items-center gap-1">
      {items.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cx(
                "relative rounded px-3 py-2 text-sm font-medium transition-colors",
                active ? "text-ink" : "text-ink-soft hover:text-ink",
              )}
            >
              {item.label}
              {active ? <span className="absolute inset-x-3 -bottom-0.5 h-0.5 bg-brass" aria-hidden /> : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function MobileMenu({
  items,
  viewer,
  signOut,
}: {
  items: Item[];
  viewer: { username: string; staff: boolean } | null;
  signOut: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="-ml-2 flex h-10 w-10 items-center justify-center rounded-full text-ink hover:bg-raised xl:hidden"
        aria-label="Abrir menú"
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <MenuIcon />
      </button>
      <dialog
        ref={dialogRef}
        onClose={() => setOpen(false)}
        className="m-0 h-dvh max-h-none w-[min(88vw,360px)] max-w-none bg-surface p-0 text-ink backdrop:bg-black/60"
        aria-label="Menú"
      >
        <div className="flex h-full flex-col">
          <div className="flex h-16 items-center justify-between px-4">
            <span className="marquee text-2xl tracking-[0.06em]">BUTACA</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-raised"
              aria-label="Cerrar menú"
            >
              <CloseIcon />
            </button>
          </div>
          <form action="/buscar" role="search" className="relative px-4">
            <label htmlFor="q-mobile" className="sr-only">
              Buscar
            </label>
            <SearchIcon className="pointer-events-none absolute left-7 top-1/2 -translate-y-1/2 text-ink-faint" width={18} height={18} />
            <input
              id="q-mobile"
              name="q"
              type="search"
              placeholder="Películas, personas, cines…"
              className="h-11 w-full rounded-full bg-raised pl-10 pr-4 text-sm outline-none focus:ring-1 focus:ring-brass"
            />
          </form>
          <nav aria-label="Principal (móvil)" className="mt-4 flex-1 overflow-y-auto px-2">
            <ul>
              {items.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={isActive(pathname, item.href) ? "page" : undefined}
                    className={cx(
                      "marquee block rounded px-3 py-3 text-3xl",
                      isActive(pathname, item.href) ? "text-brass" : "text-ink hover:bg-raised",
                    )}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="space-y-1 px-4 pb-6 text-sm">
            {viewer ? (
              <>
                <Link href="/notificaciones" className="block rounded px-3 py-2 hover:bg-raised">
                  Notificaciones
                </Link>
                <Link href="/ajustes" className="block rounded px-3 py-2 hover:bg-raised">
                  Ajustes
                </Link>
                {viewer.staff ? (
                  <Link href="/admin" className="block rounded px-3 py-2 text-brass hover:bg-raised">
                    Administración
                  </Link>
                ) : null}
                <form action={signOut}>
                  <button type="submit" className="w-full rounded px-3 py-2 text-left text-ink-soft hover:bg-raised">
                    Cerrar sesión
                  </button>
                </form>
              </>
            ) : (
              <>
                <Link href="/entrar" className="block rounded px-3 py-2 hover:bg-raised">
                  Entrar
                </Link>
                <Link href="/registro" className="block rounded bg-brass px-3 py-2 font-semibold text-on-brass">
                  Crear cuenta
                </Link>
              </>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}

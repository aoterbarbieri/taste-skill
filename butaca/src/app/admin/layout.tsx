import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { Container } from "@/components/ui";

export const metadata: Metadata = { title: { default: "Administración", template: "%s · Administración · Butaca" }, robots: { index: false } };

const LINKS = [
  ["/admin", "Resumen"],
  ["/admin/denuncias", "Denuncias"],
  ["/admin/manipulacion", "Manipulación"],
  ["/admin/usuarios", "Usuarios"],
  ["/admin/peliculas", "Películas"],
  ["/admin/cines", "Cines"],
  ["/admin/premios", "Premios"],
  ["/admin/integraciones", "Integraciones"],
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const viewer = await requireStaff();
  return (
    <Container className="pt-10">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="marquee text-5xl">Administración</h1>
        <p className="text-sm text-ink-faint">@{viewer.profile.username} · {viewer.profile.role === "admin" ? "administración" : "moderación"}</p>
      </div>
      <nav aria-label="Administración" className="rail mt-6 flex gap-1 overflow-x-auto">
        {LINKS.map(([href, label]) => (
          <Link key={href} href={href} className="shrink-0 rounded-full bg-raised px-4 py-2 text-sm text-ink-soft hover:text-ink">
            {label}
          </Link>
        ))}
      </nav>
      <div className="mt-10">{children}</div>
    </Container>
  );
}

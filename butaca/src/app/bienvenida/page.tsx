import type { Metadata } from "next";
import Link from "next/link";
import { requireViewer } from "@/lib/auth";
import { Container, buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Bienvenida", robots: { index: false } };

export default async function WelcomePage() {
  const viewer = await requireViewer("/bienvenida");
  return (
    <Container className="max-w-2xl pt-20">
      <p className="text-brass">Cuenta creada</p>
      <h1 className="marquee mt-2 text-6xl">Bienvenido a Butaca, @{viewer.profile.username}</h1>
      <p className="mt-4 text-ink-soft">
        Empieza por valorar algunas películas que hayas visto: cuantas más valores, mejores serán tus recomendaciones.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/cartelera" className={buttonClass("primary")}>Ir a la cartelera</Link>
        <Link href="/ajustes" className={buttonClass("secondary")}>Completar mi perfil</Link>
      </div>
    </Container>
  );
}

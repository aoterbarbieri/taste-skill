import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth";
import { SignInForm } from "@/components/auth-forms";
import { AuthShell } from "@/components/auth-shell";
import { Notice } from "@/components/ui";

export const metadata: Metadata = { title: "Entrar", robots: { index: false } };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  const safe = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
  if (await getViewer()) redirect(safe);
  return (
    <AuthShell title="Entrar" subtitle="Vuelve a tu butaca.">
      {error ? <div className="mb-5"><Notice tone="warn">El enlace no es válido o ha caducado. Inténtalo de nuevo.</Notice></div> : null}
      <SignInForm next={safe} />
      <p className="mt-8 text-sm text-ink-soft">
        ¿No tienes cuenta?{" "}
        <Link href="/registro" className="font-semibold text-brass hover:underline">
          Crear una
        </Link>
      </p>
    </AuthShell>
  );
}

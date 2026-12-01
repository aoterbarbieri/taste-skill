import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth";
import { SignUpForm } from "@/components/auth-forms";
import { AuthShell } from "@/components/auth-shell";

export const metadata: Metadata = { title: "Crear cuenta" };

export default async function SignUpPage() {
  if (await getViewer()) redirect("/");
  return (
    <AuthShell title="Crear cuenta" subtitle="Valora películas, escribe críticas y puntúa las salas a las que vas.">
      <SignUpForm />
      <p className="mt-8 text-sm text-ink-soft">
        ¿Ya tienes cuenta?{" "}
        <Link href="/entrar" className="font-semibold text-brass hover:underline">
          Entrar
        </Link>
      </p>
    </AuthShell>
  );
}

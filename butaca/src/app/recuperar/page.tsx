import type { Metadata } from "next";
import { ResetRequestForm } from "@/components/auth-forms";
import { AuthShell } from "@/components/auth-shell";

export const metadata: Metadata = { title: "Recuperar contraseña", robots: { index: false } };

export default function ResetPage() {
  return (
    <AuthShell title="Recuperar contraseña" subtitle="Te enviaremos un enlace para elegir una nueva.">
      <ResetRequestForm />
    </AuthShell>
  );
}

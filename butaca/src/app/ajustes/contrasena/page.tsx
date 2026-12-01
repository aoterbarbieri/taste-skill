import type { Metadata } from "next";
import { requireViewer } from "@/lib/auth";
import { NewPasswordForm } from "@/components/auth-forms";
import { Container } from "@/components/ui";

export const metadata: Metadata = { title: "Cambiar contraseña", robots: { index: false } };

export default async function PasswordPage() {
  await requireViewer("/ajustes/contrasena");
  return (
    <Container className="max-w-md pt-12">
      <h1 className="marquee text-5xl">Nueva contraseña</h1>
      <div className="mt-8">
        <NewPasswordForm />
      </div>
    </Container>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { requireViewer } from "@/lib/auth";
import { ProfileForm } from "@/components/auth-forms";
import { Avatar } from "@/components/poster";
import { Container } from "@/components/ui";

export const metadata: Metadata = { title: "Ajustes", robots: { index: false } };

export default async function SettingsPage() {
  const viewer = await requireViewer("/ajustes");
  return (
    <Container className="max-w-2xl pt-12">
      <h1 className="marquee text-5xl">Ajustes</h1>
      <div className="mt-6 flex items-center gap-4">
        <Avatar url={viewer.profile.avatar_url} name={viewer.profile.username} size={64} />
        <div className="text-sm text-ink-soft">
          <p>{viewer.email}</p>
          <Link href={`/u/${viewer.profile.username}`} className="text-brass hover:underline">Ver mi perfil público</Link>
        </div>
      </div>
      <div className="mt-10">
        <ProfileForm profile={viewer.profile} />
      </div>
      <div className="mt-12 rounded-[var(--radius-card)] bg-surface p-6 text-sm">
        <h2 className="font-semibold text-ink">Contraseña</h2>
        <p className="mt-1 text-ink-soft">
          <Link href="/ajustes/contrasena" className="text-brass hover:underline">Cambiar contraseña</Link>
        </p>
      </div>
    </Container>
  );
}

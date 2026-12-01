import "server-only";
import { getAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured } from "@/lib/env";

// Da el rol de administración a las cuentas cuyo correo (ya confirmado) figure en ADMIN_EMAILS.
// Así el dueño de la web no necesita ejecutar SQL para hacerse administrador.
export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export async function promoteIfAdminEmail(user: { id: string; email?: string | null; email_confirmed_at?: string | null } | null) {
  if (!user?.email || !user.email_confirmed_at || !isServiceRoleConfigured()) return;
  if (!adminEmails().includes(user.email.toLowerCase())) return;
  try {
    await getAdminClient().from("profiles").update({ role: "admin" }).eq("id", user.id).neq("role", "admin");
  } catch (e) {
    console.error("No se pudo asignar el rol de administración:", (e as Error).message);
  }
}

import Link from "next/link";
import { getSupabase } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { setRole, setSuspended } from "@/app/actions/admin";
import { AdminFlash, Table } from "@/components/admin-ui";
import { Pagination, buttonClass, inputClass } from "@/components/ui";

export default async function UsersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const viewer = await requireStaff();
  const supabase = await getSupabase();
  const page = Math.max(1, Number(sp.pagina) || 1);
  let q = supabase.from("profiles").select("id, username, display_name, role, is_suspended, created_at", { count: "exact" }).order("created_at", { ascending: false });
  if (sp.q) q = q.ilike("username", `%${sp.q.replace(/[%_]/g, "")}%`);
  const { data: users, count } = await q.range((page - 1) * 50, page * 50 - 1);
  return (
    <div>
      <AdminFlash sp={sp} />
      <form className="mb-6 flex gap-2">
        <input name="q" defaultValue={sp.q} placeholder="Nombre de usuario" className={`${inputClass} max-w-xs`} aria-label="Buscar usuario" />
        <button className={buttonClass("secondary")}>Buscar</button>
      </form>
      <Table>
        <thead><tr><th>Usuario</th><th>Alta</th><th>Rol</th><th>Estado</th><th>Acciones</th></tr></thead>
        <tbody>
          {(users ?? []).map((u) => (
            <tr key={u.id}>
              <td><Link href={`/u/${u.username}`} className="font-medium hover:text-brass">@{u.username}</Link></td>
              <td>{formatDate(u.created_at)}</td>
              <td>
                {viewer.profile.role === "admin" && u.id !== viewer.id ? (
                  <form action={setRole} className="flex gap-1">
                    <input type="hidden" name="userId" value={u.id} />
                    <select name="role" defaultValue={u.role} className="rounded bg-field px-2 py-1 text-xs" aria-label={`Rol de ${u.username}`}>
                      <option value="user">Usuario</option>
                      <option value="moderator">Moderación</option>
                      <option value="admin">Administración</option>
                    </select>
                    <button className="text-xs text-brass underline">Guardar</button>
                  </form>
                ) : u.role}
              </td>
              <td>{u.is_suspended ? <span className="text-velvet">Suspendida</span> : "Activa"}</td>
              <td>
                {u.id !== viewer.id ? (
                  <form action={setSuspended}>
                    <input type="hidden" name="userId" value={u.id} />
                    <input type="hidden" name="suspended" value={String(!u.is_suspended)} />
                    <button className="text-xs text-brass underline">{u.is_suspended ? "Reactivar" : "Suspender"}</button>
                  </form>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
      <Pagination page={page} totalPages={Math.ceil((count ?? 0) / 50)} hrefFor={(p) => `/admin/usuarios?${new URLSearchParams({ ...(sp.q ? { q: sp.q } : {}), pagina: String(p) })}`} />
    </div>
  );
}

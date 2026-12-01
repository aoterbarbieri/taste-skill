import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase/server";
import { ListForm } from "@/components/list-form";
import { Container } from "@/components/ui";
import { deleteList } from "@/app/actions/social";

export const metadata: Metadata = { title: "Editar lista", robots: { index: false } };

export default async function EditListPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const viewer = await requireViewer(`/listas/${id}/editar`);
  const supabase = await getSupabase();
  const { data: list } = await supabase.from("lists").select("*").eq("id", id).eq("user_id", viewer.id).maybeSingle();
  if (!list) notFound();
  return (
    <Container className="max-w-xl pt-12">
      <h1 className="marquee text-5xl">Editar lista</h1>
      <div className="mt-8">
        <ListForm list={list} />
      </div>
      <form action={deleteList} className="mt-12">
        <input type="hidden" name="listId" value={list.id} />
        <button type="submit" className="text-sm text-velvet underline">Borrar esta lista</button>
      </form>
    </Container>
  );
}

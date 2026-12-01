import { useEffect, useRef, useState } from "react";
import { SendHorizontal } from "lucide-react";
import { DocPicker } from "../components/DocPicker";
import { Markdown } from "../components/Markdown";
import { Button, PageHeader, Segmented, fmtDate, inputCls, useAsync } from "../components/ui";
import { api } from "../lib/api";

type Citation = { n: number; document: string; section: string; loc: string; excerpt: string };
type Msg = { role: "user" | "assistant"; content: string; citations?: Citation[] };
type Chat = { id: number; title: string; created_at: number };

export default function Tutor() {
  const [docs, setDocs] = useState<number[]>([]);
  const [level, setLevel] = useState<"basico" | "intermedio" | "avanzado">("intermedio");
  const [chatId, setChatId] = useState<number | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState("");
  const [chats, setChats] = useState<Chat[]>([]);
  const { busy, run } = useAsync();
  const endRef = useRef<HTMLDivElement>(null);

  const loadChats = () => api.get<Chat[]>("/tutor/chats").then(setChats).catch(() => {});
  const send = async (text = q, ids = docs) => {
    if (!text.trim()) return;
    setMsgs((m) => [...m, { role: "user", content: text }]);
    setQ("");
    const r = await run(() => api.post<{ chat_id: number; answer: string; citations: Citation[] }>("/tutor/ask", { question: text, document_ids: ids, chat_id: chatId, level }));
    if (r) {
      setChatId(r.chat_id);
      setMsgs((m) => [...m, { role: "assistant", content: r.answer, citations: r.citations }]);
      loadChats();
    }
  };
  const openChat = async (id: number) => {
    const c = await run(() => api.get<{ id: number; document_ids: number[]; messages: Msg[] }>(`/tutor/chats/${id}`));
    if (c) { setChatId(c.id); setDocs(c.document_ids); setMsgs(c.messages); }
  };

  useEffect(() => {
    loadChats();
    try {
      const raw = sessionStorage.getItem("studyai-question");
      if (raw) {
        sessionStorage.removeItem("studyai-question");
        const { q: pre, docs: d } = JSON.parse(raw);
        setDocs(d);
        send(pre, d);
      }
    } catch { /* sin pregunta pendiente */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs]);

  return (
    <div>
      <PageHeader title="Profesor particular" intro="Pregunta sobre tus apuntes. Las respuestas indican de qué documento y apartado sale cada dato.">
        <Segmented label="Nivel de explicación" value={level} onChange={setLevel} options={[["basico", "Básico"], ["intermedio", "Intermedio"], ["avanzado", "Avanzado"]]} />
      </PageHeader>
      <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="space-y-6">
          <DocPicker value={docs} onChange={setDocs} label="Apuntes para esta conversación" />
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <h2 className="text-sm font-bold">Conversaciones</h2>
              <button className="text-sm text-action hover:underline" onClick={() => { setChatId(null); setMsgs([]); }}>Nueva</button>
            </div>
            <ul className="max-h-64 space-y-0.5 overflow-y-auto text-sm">
              {chats.map((c) => (
                <li key={c.id}>
                  <button onClick={() => openChat(c.id)} className={`w-full truncate rounded-md px-2 py-1.5 text-left hover:bg-sunken ${c.id === chatId ? "font-bold" : "text-ink-soft"}`}>
                    {c.title}<span className="block text-xs font-normal text-muted">{fmtDate(c.created_at)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </aside>
        <section className="flex min-h-[60vh] flex-col rounded-xl border border-line bg-surface">
          <div className="flex-1 space-y-6 overflow-y-auto p-5 sm:p-7" aria-live="polite">
            {msgs.length === 0 && (
              <div className="text-ink-soft">
                <p className="font-bold text-ink">Prueba a preguntar:</p>
                <ul className="mt-2 space-y-1.5">
                  {["Explícame este tema como si tuviera 12 años", "¿Qué partes de estos apuntes suelen costar más?", "Resuélveme paso a paso el ejercicio 3", "¿Cómo se relaciona esto con TOK?"].map((s) => (
                    <li key={s}><button className="text-left text-action hover:underline" onClick={() => send(s)}>{s}</button></li>
                  ))}
                </ul>
              </div>
            )}
            {msgs.map((m, i) => (
              <article key={i} className={m.role === "user" ? "ml-auto max-w-[85%] rounded-2xl bg-sunken px-4 py-2.5" : ""}>
                {m.role === "user" ? <p>{m.content}</p> : (
                  <>
                    <Markdown md={m.content} className="!text-[17px]" />
                    {!!m.citations?.length && (
                      <div className="mt-3 border-t border-line pt-3">
                        <p className="text-xs font-bold text-muted">Fuentes</p>
                        <ol className="mt-1 space-y-1 text-sm">
                          {m.citations.map((c) => (
                            <li key={c.n}><span className="font-bold">[{c.n}]</span> {c.document}, {c.section}{c.loc ? ` (${c.loc})` : ""}
                              <details className="inline"><summary className="ml-1 inline cursor-pointer text-xs text-action">ver fragmento</summary><p className="mt-1 text-ink-soft">{c.excerpt}</p></details>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}
                  </>
                )}
              </article>
            ))}
            {busy && <p className="text-sm text-muted">Pensando…</p>}
            <div ref={endRef} />
          </div>
          <form className="flex gap-2 border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); send(); }}>
            <input className={`${inputCls} py-2.5`} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Escribe tu pregunta" aria-label="Tu pregunta" />
            <Button type="submit" busy={busy} aria-label="Enviar"><SendHorizontal className="size-4" /></Button>
          </form>
        </section>
      </div>
    </div>
  );
}

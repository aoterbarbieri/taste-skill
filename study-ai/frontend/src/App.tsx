import { useEffect, useState, type ComponentType } from "react";
import {
  BookOpenText, ClipboardCheck, FilePlus2, FolderOpen, GraduationCap, History, House, Layers, Menu, Moon,
  NotebookPen, Presentation, Search, Settings, Shapes, Sun, X,
} from "lucide-react";
import { ToastProvider } from "./components/ui";
import { api, type Status } from "./lib/api";
import Home from "./pages/Home";
import Library from "./pages/Library";
import Outlines from "./pages/Outlines";
import Summaries from "./pages/Summaries";
import Presentations from "./pages/Presentations";
import CreateDocs from "./pages/CreateDocs";
import Tutor from "./pages/Tutor";
import Exams from "./pages/Exams";
import IB from "./pages/IB";
import Research from "./pages/Research";
import Subjects from "./pages/Subjects";
import HistoryPage from "./pages/HistoryPage";
import SettingsPage from "./pages/SettingsPage";
import OutputPage from "./pages/OutputPage";

export type Nav = (route: string) => void;
type Route = { id: string; label: string; icon: ComponentType<{ className?: string }>; page: ComponentType<{ nav: Nav; param?: string; status?: Status | null }> };

const GROUPS: { label: string; routes: Route[] }[] = [
  { label: "", routes: [
    { id: "inicio", label: "Inicio", icon: House, page: Home },
    { id: "documentos", label: "Mis documentos", icon: FolderOpen, page: Library },
  ] },
  { label: "Crear", routes: [
    { id: "esquemas", label: "Crear esquemas", icon: Shapes, page: Outlines },
    { id: "resumenes", label: "Crear resúmenes", icon: NotebookPen, page: Summaries },
    { id: "presentaciones", label: "Crear presentaciones", icon: Presentation, page: Presentations },
    { id: "crear-documentos", label: "Crear documentos", icon: FilePlus2, page: CreateDocs },
  ] },
  { label: "Estudiar", routes: [
    { id: "profesor", label: "Profesor particular", icon: BookOpenText, page: Tutor },
    { id: "examenes", label: "Preparar exámenes", icon: ClipboardCheck, page: Exams },
    { id: "ib", label: "IB Assistant", icon: GraduationCap, page: IB },
    { id: "research", label: "Research AI", icon: Search, page: Research },
  ] },
  { label: "Organizar", routes: [
    { id: "asignaturas", label: "Mis asignaturas", icon: Layers, page: Subjects },
    { id: "historial", label: "Historial", icon: History, page: HistoryPage },
    { id: "ajustes", label: "Ajustes", icon: Settings, page: SettingsPage },
  ] },
];
const ALL = GROUPS.flatMap((g) => g.routes);

function parseHash(): [string, string | undefined] {
  const h = window.location.hash.replace(/^#\/?/, "");
  const [id, param] = h.split("/");
  return [id || "inicio", param];
}

export default function App() {
  const [[route, param], setRoute] = useState(parseHash());
  const [menuOpen, setMenuOpen] = useState(false);
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  const [status, setStatus] = useState<Status | null>(null);

  useEffect(() => {
    const on = () => { setRoute(parseHash()); setMenuOpen(false); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  useEffect(() => { api.get<Status>("/status").then(setStatus).catch(() => setStatus(null)); }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    try { localStorage.setItem("studyai-theme", dark ? "dark" : "light"); } catch { /* sin almacenamiento */ }
  }, [dark]);

  const nav: Nav = (r) => { window.location.hash = `/${r}`; };
  const current = route === "resultado" ? null : ALL.find((r) => r.id === route) ?? ALL[0];
  const Page = route === "resultado" ? OutputPage : current!.page;
  const aiLabel = !status ? "Sin conexión con el servidor" : status.ai.active === "offline" ? "Modo sin IA" : `IA: ${status.ai.model}`;

  return (
    <ToastProvider>
      <div className="flex min-h-full">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-surface focus:px-3 focus:py-2">Saltar al contenido</a>
        {menuOpen && <div className="fixed inset-0 z-30 bg-ink/30 lg:hidden" onClick={() => setMenuOpen(false)} aria-hidden />}
        <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-line bg-bg transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${menuOpen ? "translate-x-0" : "-translate-x-full"}`}>
          <div className="flex items-center justify-between px-5 pb-4 pt-5">
            <a href="#/inicio" className="flex items-center gap-2.5 text-[17px] font-bold tracking-tight">
              <span className="grid size-8 place-items-center rounded-lg bg-ink text-bg" aria-hidden>
                <svg viewBox="0 0 32 32" className="size-5"><rect x="5" y="18" width="22" height="7" rx="2" fill="var(--mark)" /><path d="M8 10h16M8 15h11" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg>
              </span>
              <span>Study <span className="hl">AI</span></span>
            </a>
            <button className="rounded-md p-1.5 text-muted hover:bg-sunken lg:hidden" onClick={() => setMenuOpen(false)} aria-label="Cerrar menú"><X className="size-5" /></button>
          </div>
          <nav className="flex-1 overflow-y-auto px-3 pb-6" aria-label="Secciones">
            {GROUPS.map((g, gi) => (
              <div key={gi} className={gi ? "mt-5" : ""}>
                {g.label && <p className="mb-1 px-2 text-xs font-bold text-muted">{g.label}</p>}
                <ul className="space-y-0.5">
                  {g.routes.map((r) => {
                    const active = current?.id === r.id;
                    const Icon = r.icon;
                    return (
                      <li key={r.id}>
                        <a href={`#/${r.id}`} aria-current={active ? "page" : undefined}
                          className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[14.5px] ${active ? "font-bold text-ink" : "text-ink-soft hover:bg-sunken hover:text-ink"}`}>
                          <Icon className={`size-[18px] shrink-0 ${active ? "text-ink" : "text-muted"}`} />
                          <span className={active ? "hl" : ""}>{r.label}</span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-bg/90 px-4 py-2.5 backdrop-blur sm:px-8">
            <button className="rounded-md p-1.5 text-ink-soft hover:bg-sunken lg:hidden" onClick={() => setMenuOpen(true)} aria-label="Abrir menú"><Menu className="size-5" /></button>
            <a href="#/ajustes" className="flex items-center gap-2 rounded-full border border-line px-3 py-1 text-xs text-ink-soft hover:bg-sunken" title={status?.ai.offline_note}>
              <span className={`size-2 rounded-full ${!status ? "bg-bad" : status.ai.active === "offline" ? "bg-warn" : "bg-ok"}`} aria-hidden />
              {aiLabel}
            </a>
            <button className="ml-auto rounded-md p-2 text-ink-soft hover:bg-sunken" onClick={() => setDark((d) => !d)}
              aria-label={dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}>
              {dark ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
            </button>
          </header>
          <main id="main" className="mx-auto w-full max-w-[1180px] flex-1 px-4 py-8 sm:px-8">
            <Page nav={nav} param={param} status={status} />
          </main>
        </div>
      </div>
    </ToastProvider>
  );
}

import { useEffect, useId, useState } from "react";

/** Renderiza código Mermaid en el navegador (carga diferida, modo estricto: sin scripts ni HTML). */
export function Mermaid({ code }: { code: string }) {
  const id = useId().replace(/:/g, "");
  const [svg, setSvg] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const m = (await import("mermaid")).default;
        const dark = document.documentElement.classList.contains("dark");
        m.initialize({ startOnLoad: false, securityLevel: "strict", theme: dark ? "dark" : "neutral", fontFamily: "Atkinson Hyperlegible" });
        const { svg } = await m.render(`m${id}`, code);
        if (alive) { setSvg(svg); setError(""); }
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : "No se pudo dibujar el diagrama.");
      }
    })();
    return () => { alive = false; };
  }, [code, id]);
  if (error) return <p className="text-sm text-bad">El diagrama Mermaid no se pudo dibujar: {error}</p>;
  return <div className="mermaid-box overflow-x-auto" dangerouslySetInnerHTML={{ __html: svg }} />;
}

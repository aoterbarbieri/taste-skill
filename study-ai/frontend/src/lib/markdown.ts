import DOMPurify from "dompurify";
import katex from "katex";
import { marked } from "marked";

marked.setOptions({ gfm: true, breaks: false });

function renderMath(src: string): string {
  // $$…$$ y $…$ con KaTeX (salida segura, sin HTML del usuario)
  return src
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => {
      try { return katex.renderToString(tex, { displayMode: true, throwOnError: false }); } catch { return _; }
    })
    .replace(/(?<![\\$])\$([^$\n]{1,200}?)\$/g, (m, tex) => {
      if (/^\s|\s$/.test(tex)) return m;
      try { return katex.renderToString(tex, { throwOnError: false }); } catch { return m; }
    });
}

/** Convierte Markdown (de la IA o del estudiante) en HTML SANEADO. */
export function mdToHtml(md: string): string {
  const withTags = md
    .replace(/\[(EXPLICACI[ÓO]N)\]/gi, '<span class="tag-explain">Explicación</span>')
    .replace(/\[(VERIFICAR)\]/gi, '<span class="tag-verify">Verificar</span>');
  const html = marked.parse(renderMath(withTags), { async: false }) as string;
  return DOMPurify.sanitize(html, { ADD_ATTR: ["aria-hidden"], FORBID_TAGS: ["style", "iframe", "form", "input"] });
}

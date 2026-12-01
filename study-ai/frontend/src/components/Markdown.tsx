import { useMemo } from "react";
import { mdToHtml } from "../lib/markdown";

export function Markdown({ md, className = "" }: { md: string; className?: string }) {
  const html = useMemo(() => mdToHtml(md || ""), [md]);
  // HTML saneado con DOMPurify en mdToHtml
  return <div className={`prose-study ${className}`} dangerouslySetInnerHTML={{ __html: html }} />;
}

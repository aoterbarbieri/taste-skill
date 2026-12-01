import { Container } from "./ui";

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <Container className="grid max-w-5xl gap-12 pt-12 md:grid-cols-[1fr_420px] md:pt-20">
      <div className="hidden md:block">
        <div aria-hidden className="grid w-fit grid-cols-8 gap-2">
          {Array.from({ length: 48 }).map((_, i) => (
            <span key={i} className={`h-6 w-6 rounded-t-md ${i === 27 ? "bg-brass" : "bg-raised"}`} />
          ))}
        </div>
        <p className="marquee mt-8 max-w-sm text-4xl text-ink-soft">Fila 4, butaca 4. La tuya.</p>
      </div>
      <div>
        <h1 className="marquee text-5xl">{title}</h1>
        <p className="mt-2 text-ink-soft">{subtitle}</p>
        <div className="mt-8">{children}</div>
      </div>
    </Container>
  );
}

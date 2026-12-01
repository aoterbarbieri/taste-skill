import { Container } from "./ui";

export function ProsePage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Container className="max-w-3xl pt-12">
      <h1 className="marquee text-6xl">{title}</h1>
      <div className="mt-8 space-y-5 text-[16px] leading-relaxed text-ink-soft [&_a]:text-brass [&_a]:underline [&_h2]:marquee [&_h2]:pt-6 [&_h2]:text-3xl [&_h2]:text-ink [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-ink">
        {children}
      </div>
    </Container>
  );
}

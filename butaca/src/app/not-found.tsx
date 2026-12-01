import Link from "next/link";
import { Container, buttonClass } from "@/components/ui";

export default function NotFound() {
  return (
    <Container className="max-w-2xl pt-24 text-center">
      <p className="marquee text-[9rem] leading-none text-ink-faint">404</p>
      <h1 className="marquee mt-4 text-5xl">Esta sala está vacía</h1>
      <p className="mt-3 text-ink-soft">La página que buscas no existe o se ha retirado.</p>
      <div className="mt-8 flex justify-center gap-3">
        <Link href="/" className={buttonClass("primary")}>Ir al inicio</Link>
        <Link href="/buscar" className={buttonClass("secondary")}>Buscar</Link>
      </div>
    </Container>
  );
}

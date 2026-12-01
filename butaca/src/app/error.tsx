"use client";
import { useEffect } from "react";
import { Button, Container } from "@/components/ui";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <Container className="max-w-2xl pt-24 text-center">
      <h1 className="marquee text-5xl">Se ha cortado la proyección</h1>
      <p className="mt-3 text-ink-soft">Ha ocurrido un error inesperado. Puedes intentarlo de nuevo.</p>
      {error.digest ? <p className="mt-2 text-xs text-ink-faint">Referencia: {error.digest}</p> : null}
      <Button className="mt-8" onClick={reset}>Reintentar</Button>
    </Container>
  );
}

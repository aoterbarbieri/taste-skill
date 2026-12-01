"use client";
import { ChevronLeft, ChevronRight } from "./icons";

export function RailButtons({ targetId }: { targetId: string }) {
  const scroll = (dir: 1 | -1) => {
    const el = document.getElementById(targetId);
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: "smooth" });
  };
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[30%] hidden justify-between md:flex">
      <button
        type="button"
        onClick={() => scroll(-1)}
        className="pointer-events-auto -mx-5 flex h-11 w-11 items-center justify-center rounded-full bg-raised/95 text-ink ring-1 ring-line hover:bg-field"
        aria-label="Desplazar a la izquierda"
        aria-controls={targetId}
      >
        <ChevronLeft />
      </button>
      <button
        type="button"
        onClick={() => scroll(1)}
        className="pointer-events-auto -mx-5 flex h-11 w-11 items-center justify-center rounded-full bg-raised/95 text-ink ring-1 ring-line hover:bg-field"
        aria-label="Desplazar a la derecha"
        aria-controls={targetId}
      >
        <ChevronRight />
      </button>
    </div>
  );
}

"use client";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { usePathname } from "next/navigation";
import { toggleListItem, toggleMovieFlag } from "@/app/actions/social";
import { BookmarkIcon, CheckIcon, EyeIcon, HeartIcon, PlayIcon, PlusIcon } from "./icons";
import { Button, cx } from "./ui";

type Flags = { watched: boolean; watchlist: boolean; favorite: boolean };

export function MovieActions({
  movieId,
  initial,
  lists,
  signedIn,
}: {
  movieId: number;
  initial: Flags;
  lists: { id: number; title: string; hasMovie: boolean }[];
  signedIn: boolean;
}) {
  const [flags, setFlags] = useState(initial);
  const [listState, setListState] = useState(lists);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const path = usePathname();

  if (!signedIn) {
    return (
      <p className="text-sm text-ink-soft">
        <Link href={`/entrar?next=${encodeURIComponent(path)}`} className="font-semibold text-brass hover:underline">
          Entra
        </Link>{" "}
        para marcarla como vista, guardarla para más tarde o añadirla a tus listas.
      </p>
    );
  }

  const toggle = (flag: keyof Flags) =>
    start(async () => {
      const value = !flags[flag];
      const prev = flags;
      setFlags((f) => ({ ...f, [flag]: value, ...(flag === "watched" && value ? { watchlist: false } : {}) }));
      const res = await toggleMovieFlag(movieId, flag, value);
      if (!res.ok) {
        setFlags(prev);
        setError(res.message ?? "No se pudo guardar");
      } else setError(null);
    });

  const toggleList = (listId: number, add: boolean) =>
    start(async () => {
      setListState((ls) => ls.map((l) => (l.id === listId ? { ...l, hasMovie: add } : l)));
      const res = await toggleListItem(listId, movieId, add);
      if (!res.ok) {
        setListState((ls) => ls.map((l) => (l.id === listId ? { ...l, hasMovie: !add } : l)));
        setError(res.message ?? "No se pudo actualizar la lista");
      }
    });

  const items: { key: keyof Flags; on: string; off: string; Icon: typeof EyeIcon }[] = [
    { key: "watched", on: "Vista", off: "Marcar como vista", Icon: EyeIcon },
    { key: "watchlist", on: "En pendientes", off: "Ver más tarde", Icon: BookmarkIcon },
    { key: "favorite", on: "Favorita", off: "Favorita", Icon: HeartIcon },
  ];

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {items.map(({ key, on, off, Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => toggle(key)}
            aria-pressed={flags[key]}
            disabled={pending}
            className={cx(
              "inline-flex min-h-10 items-center gap-2 rounded-[var(--radius-card)] px-3 text-sm font-medium transition-colors",
              flags[key] ? "bg-ink text-ground" : "bg-raised text-ink-soft hover:text-ink",
            )}
          >
            <Icon width={17} height={17} fill={flags[key] && key !== "watched" ? "currentColor" : "none"} />
            {flags[key] ? on : off}
          </button>
        ))}
        <button
          type="button"
          onClick={() => dialogRef.current?.showModal()}
          className="inline-flex min-h-10 items-center gap-2 rounded-[var(--radius-card)] bg-raised px-3 text-sm font-medium text-ink-soft hover:text-ink"
          aria-haspopup="dialog"
        >
          <PlusIcon width={17} height={17} /> Añadir a una lista
        </button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-velvet">
          {error}
        </p>
      ) : null}
      <dialog
        ref={dialogRef}
        aria-labelledby="lists-title"
        className="m-auto w-[min(92vw,420px)] rounded-[var(--radius-card)] bg-surface p-6 text-ink backdrop:bg-black/70"
      >
        <h2 id="lists-title" className="marquee text-2xl">
          Tus listas
        </h2>
        {listState.length ? (
          <ul className="mt-4 max-h-72 space-y-1 overflow-y-auto">
            {listState.map((l) => (
              <li key={l.id}>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => toggleList(l.id, !l.hasMovie)}
                  aria-pressed={l.hasMovie}
                  className="flex w-full items-center justify-between gap-3 rounded px-3 py-2.5 text-left text-sm hover:bg-raised"
                >
                  <span>{l.title}</span>
                  {l.hasMovie ? <CheckIcon className="text-brass" /> : <PlusIcon className="text-ink-faint" />}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-ink-soft">Aún no tienes listas.</p>
        )}
        <div className="mt-5 flex justify-between gap-2">
          <Link href={`/listas/nueva?pelicula=${movieId}`} className="inline-flex items-center text-sm font-semibold text-brass hover:underline">
            Crear lista nueva
          </Link>
          <Button type="button" variant="secondary" onClick={() => dialogRef.current?.close()}>
            Hecho
          </Button>
        </div>
      </dialog>
    </div>
  );
}

// El reproductor solo se carga al pulsar (no se envía nada a YouTube/Vimeo antes)
export function TrailerEmbed({ site, videoKey, title }: { site: string; videoKey: string; title: string }) {
  const [play, setPlay] = useState(false);
  const src =
    site === "Vimeo"
      ? `https://player.vimeo.com/video/${videoKey}?autoplay=1&dnt=1`
      : `https://www.youtube-nocookie.com/embed/${videoKey}?autoplay=1&rel=0`;
  return (
    <div className="relative aspect-video overflow-hidden rounded-[var(--radius-card)] bg-sunken">
      {play ? (
        <iframe
          src={src}
          title={`Tráiler de ${title}`}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          className="absolute inset-0 h-full w-full"
        />
      ) : (
        <button
          type="button"
          onClick={() => setPlay(true)}
          className="group absolute inset-0 flex flex-col items-center justify-center gap-3 text-ink"
        >
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-brass text-on-brass transition-transform group-hover:scale-105">
            <PlayIcon width={28} height={28} fill="currentColor" />
          </span>
          <span className="text-sm font-semibold">Reproducir tráiler</span>
          <span className="max-w-xs text-center text-xs text-ink-faint">
            Se cargará el reproductor de {site === "Vimeo" ? "Vimeo" : "YouTube (modo de privacidad mejorada)"}.
          </span>
        </button>
      )}
    </div>
  );
}

export function SortSelect({
  name,
  value,
  options,
  label,
  extra,
}: {
  name: string;
  value: string;
  options: [string, string][];
  label: string;
  extra?: Record<string, string>;
}) {
  return (
    <form method="get" className="flex items-center gap-2">
      {Object.entries(extra ?? {}).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <label htmlFor={`sort-${name}`} className="text-sm text-ink-soft">
        {label}
      </label>
      <select
        id={`sort-${name}`}
        name={name}
        defaultValue={value}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="min-h-10 rounded-[var(--radius-card)] bg-field px-3 text-sm text-ink outline-none focus:ring-1 focus:ring-brass"
      >
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      <noscript>
        <button type="submit" className="rounded bg-raised px-3 py-2 text-sm">
          Aplicar
        </button>
      </noscript>
    </form>
  );
}

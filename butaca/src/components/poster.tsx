"use client";
import Image from "next/image";
import { tmdbLoader } from "@/lib/tmdb/images";
import { cx } from "./ui";

const posterLoader = tmdbLoader("poster");
const backdropLoader = tmdbLoader("backdrop");
const profileLoader = tmdbLoader("profile");

// Cartel de TMDB o, si no existe, cartel tipográfico (nunca una imagen inventada).
export function Poster({
  path,
  title,
  sizes = "(min-width: 1024px) 200px, 40vw",
  priority = false,
  className,
}: {
  path: string | null;
  title: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
}) {
  return (
    <div className={cx("@container relative aspect-[2/3] overflow-hidden rounded-[var(--radius-card)] bg-raised", className)}>
      {path ? (
        <Image
          loader={posterLoader}
          src={path}
          alt={`Cartel de ${title}`}
          fill
          sizes={sizes}
          priority={priority}
          className="object-cover"
        />
      ) : (
        <div className="absolute inset-0 flex flex-col justify-between p-[8cqw]" aria-label={`${title} (sin cartel)`} role="img">
          <span className="block h-[2cqw] min-h-0.5 w-[22cqw] bg-brass" />
          <span className="marquee line-clamp-5 text-ink" style={{ fontSize: "clamp(8px, 13cqw, 30px)" }}>
            {title}
          </span>
          <span className="text-[10px] text-ink-faint @max-[110px]:hidden">Sin cartel disponible</span>
        </div>
      )}
    </div>
  );
}

export function Backdrop({ path, alt, priority = false, className }: { path: string; alt: string; priority?: boolean; className?: string }) {
  return (
    <Image
      loader={backdropLoader}
      src={path}
      alt={alt}
      fill
      sizes="100vw"
      priority={priority}
      className={cx("object-cover", className)}
    />
  );
}

export function PersonPhoto({ path, name, className }: { path: string | null; name: string; className?: string }) {
  return (
    <div className={cx("relative aspect-square overflow-hidden rounded-full bg-raised", className)}>
      {path ? (
        <Image loader={profileLoader} src={path} alt={name} fill sizes="96px" className="object-cover" />
      ) : (
        <span className="marquee absolute inset-0 flex items-center justify-center text-lg text-ink-faint" aria-hidden>
          {name
            .split(" ")
            .slice(0, 2)
            .map((w) => w[0])
            .join("")}
        </span>
      )}
    </div>
  );
}

export function Avatar({ url, name, size = 40 }: { url: string | null; name: string; size?: number }) {
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-raised text-ink-soft"
      style={{ width: size, height: size }}
    >
      {url ? (
        <Image src={url} alt="" fill sizes={`${size}px`} className="object-cover" />
      ) : (
        <span className="marquee" style={{ fontSize: size * 0.45 }} aria-hidden>
          {name.slice(0, 1).toUpperCase()}
        </span>
      )}
    </span>
  );
}

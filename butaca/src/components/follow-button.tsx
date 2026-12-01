"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { usePathname } from "next/navigation";
import { toggleFollow } from "@/app/actions/social";
import { buttonClass } from "./ui";

export function FollowButton({ targetId, initial, signedIn }: { targetId: string; initial: boolean; signedIn: boolean }) {
  const [following, setFollowing] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const path = usePathname();
  if (!signedIn) {
    return (
      <Link href={`/entrar?next=${encodeURIComponent(path)}`} className={buttonClass("primary")}>
        Seguir
      </Link>
    );
  }
  return (
    <div>
      <button
        type="button"
        disabled={pending}
        aria-pressed={following}
        className={buttonClass(following ? "secondary" : "primary")}
        onClick={() =>
          start(async () => {
            setFollowing(!following);
            const res = await toggleFollow(targetId, path);
            if (!res.ok) {
              setFollowing(following);
              setError(res.message ?? "Error");
            }
          })
        }
      >
        {following ? "Siguiendo" : "Seguir"}
      </button>
      {error ? <p role="alert" className="mt-1 text-xs text-velvet">{error}</p> : null}
    </div>
  );
}

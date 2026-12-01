"use client";
import { useActionState, useRef, useEffect } from "react";
import { addComment } from "@/app/actions/social";
import { Button, cx, inputClass } from "./ui";

export function CommentForm({ reviewId }: { reviewId: number }) {
  const [state, action, pending] = useActionState(addComment, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-3">
      <input type="hidden" name="reviewId" value={reviewId} />
      <label htmlFor="comment-body" className="text-sm font-semibold text-ink">
        Añadir un comentario
      </label>
      <textarea id="comment-body" name="body" rows={3} maxLength={2000} required className={cx(inputClass, "leading-relaxed")} />
      {state.errors?.body ? <p className="text-xs text-velvet">{state.errors.body}</p> : null}
      {state.message ? (
        <p role="status" className={state.ok ? "text-sm text-good" : "text-sm text-velvet"}>
          {state.message}
        </p>
      ) : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Publicando…" : "Comentar"}
      </Button>
    </form>
  );
}

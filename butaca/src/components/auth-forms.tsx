"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { requestPasswordReset, signIn, signUp, updatePassword, updateProfile } from "@/app/actions/auth";
import { Button, Field, Notice, inputClass } from "./ui";
import { submitWithoutReset } from "./use-form-action";

export function SignInForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(signIn, {});
  const e = state.errors ?? {};
  return (
    <form action={action} onSubmit={submitWithoutReset(action)} className="space-y-5" noValidate>
      <input type="hidden" name="next" value={next} />
      {state.message ? <Notice tone="warn">{state.message}</Notice> : null}
      <Field label="Correo electrónico" name="email" error={e.email}>
        <input id="email" name="email" type="email" autoComplete="email" required className={inputClass} aria-invalid={Boolean(e.email)} />
      </Field>
      <Field label="Contraseña" name="password" error={e.password}>
        <input id="password" name="password" type="password" autoComplete="current-password" required className={inputClass} />
      </Field>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Entrando…" : "Entrar"}
      </Button>
      <p className="text-center text-sm text-ink-soft">
        <Link href="/recuperar" className="hover:text-ink">
          He olvidado mi contraseña
        </Link>
      </p>
    </form>
  );
}

export function SignUpForm() {
  const [state, action, pending] = useActionState(signUp, {});
  const [startedAt] = useState(() => Date.now());
  const e = state.errors ?? {};
  if (state.ok) return <Notice tone="ok">{state.message}</Notice>;
  return (
    <form action={action} onSubmit={submitWithoutReset(action)} className="space-y-5" noValidate>
      <input type="hidden" name="startedAt" value={startedAt} />
      {/* Campo trampa: invisible para personas */}
      <div aria-hidden className="absolute -left-[9999px]">
        <label htmlFor="website">No rellenar</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      {state.message ? <Notice tone="warn">{state.message}</Notice> : null}
      <Field label="Nombre de usuario" name="username" error={e.username} hint="Aparecerá en tus críticas. Letras, números y guion bajo.">
        <input id="username" name="username" autoComplete="username" required minLength={3} maxLength={24} pattern="[A-Za-z0-9_]{3,24}" className={inputClass} />
      </Field>
      <Field label="Correo electrónico" name="email" error={e.email} hint="No se mostrará públicamente.">
        <input id="email" name="email" type="email" autoComplete="email" required className={inputClass} />
      </Field>
      <Field label="Contraseña" name="password" error={e.password} hint="Mínimo 10 caracteres.">
        <input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} className={inputClass} />
      </Field>
      <div className="space-y-1">
        <label className="flex items-start gap-3 text-sm text-ink-soft">
          <input type="checkbox" name="acceptTerms" className="mt-0.5 h-5 w-5 accent-[var(--brass)]" />
          <span>
            Acepto las{" "}
            <Link href="/normas" className="text-brass underline" target="_blank">
              normas de la comunidad
            </Link>{" "}
            y la{" "}
            <Link href="/privacidad" className="text-brass underline" target="_blank">
              política de privacidad
            </Link>
            .
          </span>
        </label>
        {e.acceptTerms ? <p className="text-xs font-medium text-velvet">{e.acceptTerms}</p> : null}
      </div>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Creando cuenta…" : "Crear cuenta"}
      </Button>
    </form>
  );
}

export function ResetRequestForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, {});
  const e = state.errors ?? {};
  if (state.ok) return <Notice tone="ok">{state.message}</Notice>;
  return (
    <form action={action} onSubmit={submitWithoutReset(action)} className="space-y-5" noValidate>
      <Field label="Correo electrónico" name="email" error={e.email}>
        <input id="email" name="email" type="email" autoComplete="email" required className={inputClass} />
      </Field>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Enviando…" : "Enviar enlace"}
      </Button>
    </form>
  );
}

export function NewPasswordForm() {
  const [state, action, pending] = useActionState(updatePassword, {});
  const e = state.errors ?? {};
  return (
    <form action={action} onSubmit={submitWithoutReset(action)} className="space-y-5" noValidate>
      {state.message ? <Notice tone={state.ok ? "ok" : "warn"}>{state.message}</Notice> : null}
      <Field label="Nueva contraseña" name="password" error={e.password}>
        <input id="password" name="password" type="password" autoComplete="new-password" minLength={10} required className={inputClass} />
      </Field>
      <Field label="Repite la contraseña" name="confirm" error={e.confirm}>
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" required className={inputClass} />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Guardando…" : "Cambiar contraseña"}
      </Button>
    </form>
  );
}

export function ProfileForm({
  profile,
}: {
  profile: { username: string; display_name: string | null; bio: string | null; city: string | null };
}) {
  const [state, action, pending] = useActionState(updateProfile, {});
  const e = state.errors ?? {};
  return (
    <form action={action} onSubmit={submitWithoutReset(action)} className="space-y-5" noValidate encType="multipart/form-data">
      {state.message ? <Notice tone={state.ok ? "ok" : "warn"}>{state.message}</Notice> : null}
      <Field label="Nombre de usuario" name="username" error={e.username}>
        <input id="username" name="username" defaultValue={profile.username} required className={inputClass} />
      </Field>
      <Field label="Nombre visible (opcional)" name="displayName" error={e.displayName}>
        <input id="displayName" name="displayName" maxLength={60} defaultValue={profile.display_name ?? ""} className={inputClass} />
      </Field>
      <Field label="Ciudad (opcional)" name="city" error={e.city}>
        <input id="city" name="city" maxLength={80} defaultValue={profile.city ?? ""} className={inputClass} />
      </Field>
      <Field label="Biografía (opcional)" name="bio" error={e.bio}>
        <textarea id="bio" name="bio" rows={4} maxLength={500} defaultValue={profile.bio ?? ""} className={inputClass} />
      </Field>
      <Field label="Fotografía de perfil" name="avatar" error={e.avatar} hint="JPG, PNG o WebP. Máximo 2 MB.">
        <input id="avatar" name="avatar" type="file" accept="image/jpeg,image/png,image/webp" className="block text-sm text-ink-soft file:mr-3 file:rounded file:border-0 file:bg-raised file:px-3 file:py-2 file:text-ink" />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Guardando…" : "Guardar perfil"}
      </Button>
    </form>
  );
}

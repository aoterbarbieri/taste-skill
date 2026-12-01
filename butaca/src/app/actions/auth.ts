"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { getSupabase } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { fieldErrors, signInSchema, signUpSchema, profileSchema, type ActionState } from "@/lib/validation";
import { requireViewer } from "@/lib/auth";
import { promoteIfAdminEmail } from "@/lib/admin-bootstrap";

function safeNext(value: FormDataEntryValue | null): string {
  const v = typeof value === "string" ? value : "";
  return v.startsWith("/") && !v.startsWith("//") ? v : "/";
}

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  return host ? `${proto}://${host}` : publicEnv.siteUrl;
}

export async function signUp(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = signUpSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };

  // Protección básica contra bots: el formulario debe tardar al menos 3 segundos en enviarse
  const startedAt = Number(formData.get("startedAt"));
  if (!startedAt || Date.now() - startedAt < 3000) {
    return { message: "Envío demasiado rápido. Revisa los datos y vuelve a intentarlo." };
  }

  const supabase = await getSupabase();
  const { data: taken } = await supabase
    .from("profiles")
    .select("id")
    .eq("username", parsed.data.username)
    .maybeSingle();
  if (taken) return { errors: { username: "Ese nombre de usuario ya está en uso" } };

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { username: parsed.data.username },
      emailRedirectTo: `${await origin()}/auth/confirm?next=/bienvenida`,
    },
  });
  if (error) {
    if (error.code === "user_already_exists") return { errors: { email: "Ya hay una cuenta con ese correo" } };
    if (error.code === "weak_password") return { errors: { password: "Contraseña demasiado débil" } };
    if (error.code === "over_email_send_rate_limit")
      return { message: "Se han enviado demasiados correos. Espera unos minutos." };
    return { message: "No se pudo crear la cuenta. Inténtalo de nuevo." };
  }
  // Con confirmación por correo activada no hay sesión hasta confirmar.
  if (!data.session) {
    return {
      ok: true,
      message: "Te hemos enviado un correo para confirmar la cuenta. Ábrelo para terminar el registro.",
    };
  }
  await promoteIfAdminEmail(data.user);
  revalidatePath("/", "layout");
  redirect("/bienvenida");
}

export async function signIn(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = signInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const supabase = await getSupabase();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.code === "email_not_confirmed") return { message: "Confirma tu correo antes de entrar." };
    return { message: "Correo o contraseña incorrectos." };
  }
  await promoteIfAdminEmail(data.user);
  revalidatePath("/", "layout");
  redirect(safeNext(formData.get("next")));
}

export async function signOut() {
  const supabase = await getSupabase();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}

export async function requestPasswordReset(_: ActionState, formData: FormData): Promise<ActionState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) return { errors: { email: "Correo no válido" } };
  const supabase = await getSupabase();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await origin()}/auth/confirm?next=/ajustes/contrasena`,
  });
  // Misma respuesta exista o no la cuenta, para no revelar qué correos están registrados.
  return { ok: true, message: "Si existe una cuenta con ese correo, recibirás un enlace para cambiar la contraseña." };
}

export async function updatePassword(_: ActionState, formData: FormData): Promise<ActionState> {
  await requireViewer("/ajustes/contrasena");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < 10) return { errors: { password: "La contraseña necesita al menos 10 caracteres" } };
  if (password !== confirm) return { errors: { confirm: "Las contraseñas no coinciden" } };
  const supabase = await getSupabase();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { message: "No se pudo cambiar la contraseña. Vuelve a solicitar el enlace." };
  return { ok: true, message: "Contraseña actualizada." };
}

export async function updateProfile(_: ActionState, formData: FormData): Promise<ActionState> {
  const viewer = await requireViewer("/ajustes");
  const parsed = profileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const supabase = await getSupabase();

  let avatarUrl: string | undefined;
  const file = formData.get("avatar");
  if (file instanceof File && file.size > 0) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      return { errors: { avatar: "Formato no admitido (JPG, PNG o WebP)" } };
    }
    if (file.size > 2 * 1024 * 1024) return { errors: { avatar: "La imagen no puede superar 2 MB" } };
    const ext = file.type.split("/")[1];
    const path = `${viewer.id}/avatar-${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage.from("avatars").upload(path, file, {
      contentType: file.type,
      upsert: true,
    });
    if (upErr) return { errors: { avatar: "No se pudo subir la imagen" } };
    avatarUrl = supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      username: parsed.data.username,
      display_name: parsed.data.displayName,
      bio: parsed.data.bio,
      city: parsed.data.city,
      ...(avatarUrl ? { avatar_url: avatarUrl } : {}),
    })
    .eq("id", viewer.id);
  if (error) {
    if (error.code === "23505") return { errors: { username: "Ese nombre de usuario ya está en uso" } };
    return { message: "No se pudo guardar el perfil." };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Perfil guardado." };
}

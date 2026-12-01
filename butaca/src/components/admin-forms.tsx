"use client";
import { useActionState } from "react";
import { importAwardsCsv, saveCinema } from "@/app/actions/admin";
import { Button, Field, Notice, inputClass } from "./ui";
import { submitWithoutReset } from "./use-form-action";

type Cinema = {
  id: number; name: string; city: string; province: string | null; address: string | null; postal_code: string | null;
  chain: string | null; website: string | null; screens_count: number | null; accessibility: string[]; services: string[];
  technologies: string[]; source_url: string | null;
};

export function CinemaAdminForm({ cinema }: { cinema?: Cinema }) {
  const [state, action, pending] = useActionState(saveCinema, {});
  const e = state.errors ?? {};
  return (
    <form action={action} onSubmit={submitWithoutReset(action)} className="grid gap-4 md:grid-cols-2" noValidate>
      {cinema ? <input type="hidden" name="cinemaId" value={cinema.id} /> : null}
      {state.message ? <div className="md:col-span-2"><Notice tone="warn">{state.message}</Notice></div> : null}
      <Field label="Nombre" name="name" error={e.name}><input id="name" name="name" defaultValue={cinema?.name} className={inputClass} /></Field>
      <Field label="Cadena" name="chain" error={e.chain}><input id="chain" name="chain" defaultValue={cinema?.chain ?? ""} className={inputClass} /></Field>
      <Field label="Dirección" name="address" error={e.address}><input id="address" name="address" defaultValue={cinema?.address ?? ""} className={inputClass} /></Field>
      <Field label="Código postal" name="postalCode" error={e.postalCode}><input id="postalCode" name="postalCode" defaultValue={cinema?.postal_code ?? ""} className={inputClass} /></Field>
      <Field label="Localidad" name="city" error={e.city}><input id="city" name="city" defaultValue={cinema?.city} className={inputClass} /></Field>
      <Field label="Provincia" name="province" error={e.province}><input id="province" name="province" defaultValue={cinema?.province ?? ""} className={inputClass} /></Field>
      <Field label="Número de salas" name="screensCount" error={e.screensCount}><input id="screensCount" name="screensCount" type="number" min={1} max={60} defaultValue={cinema?.screens_count ?? ""} className={inputClass} /></Field>
      <Field label="Web oficial" name="website" error={e.website}><input id="website" name="website" defaultValue={cinema?.website ?? ""} className={inputClass} /></Field>
      <Field label="Tecnologías (separadas por comas)" name="technologies"><input id="technologies" name="technologies" defaultValue={cinema?.technologies.join(", ")} className={inputClass} /></Field>
      <Field label="Servicios (separados por comas)" name="services"><input id="services" name="services" defaultValue={cinema?.services.join(", ")} className={inputClass} /></Field>
      <Field label="Accesibilidad (separada por comas)" name="accessibility"><input id="accessibility" name="accessibility" defaultValue={cinema?.accessibility.join(", ")} className={inputClass} /></Field>
      <Field label="URL de la fuente de los datos" name="sourceUrl" error={e.sourceUrl} hint="Web oficial del cine u otra fuente verificable."><input id="sourceUrl" name="sourceUrl" defaultValue={cinema?.source_url ?? ""} className={inputClass} /></Field>
      <div className="md:col-span-2"><Button type="submit" disabled={pending}>{pending ? "Guardando…" : cinema ? "Guardar cine" : "Crear cine"}</Button></div>
    </form>
  );
}

export function AwardsCsvForm() {
  const [state, action, pending] = useActionState(importAwardsCsv, {});
  return (
    <form action={action} className="space-y-4" encType="multipart/form-data">
      {state.message ? <Notice tone={state.ok ? "ok" : "warn"}><span className="whitespace-pre-line">{state.message}</span></Notice> : null}
      <Field label="Archivo CSV" name="csv" hint="Cabecera: organismo,categoria,anio,resultado,tmdb_id,candidatos,fuente_url">
        <input id="csv" name="csv" type="file" accept=".csv,text/csv" className="block text-sm text-ink-soft file:mr-3 file:rounded file:border-0 file:bg-raised file:px-3 file:py-2 file:text-ink" />
      </Field>
      <Button type="submit" disabled={pending}>{pending ? "Importando…" : "Importar"}</Button>
    </form>
  );
}

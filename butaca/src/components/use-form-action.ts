"use client";
import { startTransition, type FormEvent } from "react";

// Envía el formulario a una acción de useActionState sin el reinicio automático de React 19,
// para que el usuario no pierda lo escrito si el servidor devuelve errores de validación.
export function submitWithoutReset(action: (formData: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
    startTransition(() => action(formData));
  };
}

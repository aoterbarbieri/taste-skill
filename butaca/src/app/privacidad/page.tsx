import type { Metadata } from "next";
import { ProsePage } from "@/components/prose-page";

export const metadata: Metadata = { title: "Privacidad" };

export default function PrivacyPage() {
  return (
    <ProsePage title="Privacidad">
      <p>
        <strong>Borrador pendiente de revisión legal.</strong> Este texto describe el funcionamiento técnico de la aplicación y
        debe completarse con los datos del responsable del tratamiento antes de publicarla.
      </p>
      <h2>Qué datos guardamos</h2>
      <ul>
        <li>Tu correo electrónico y contraseña cifrada, gestionados por Supabase Auth. El correo nunca se muestra públicamente.</li>
        <li>Tu perfil público: nombre de usuario, nombre visible, biografía, ciudad y fotografía, si los añades.</li>
        <li>Tus valoraciones, críticas, comentarios, listas públicas, películas vistas, pendientes y favoritas, que son públicas.</li>
        <li>Tus listas privadas y notificaciones, que solo ves tú.</li>
      </ul>
      <h2>Servicios de terceros</h2>
      <ul>
        <li>Las imágenes de películas se cargan desde los servidores de TMDB.</li>
        <li>Los tráileres solo se cargan (desde YouTube en modo de privacidad mejorada o Vimeo) cuando pulsas «Reproducir».</li>
        <li>No usamos cookies publicitarias. Las cookies de sesión son necesarias para mantenerte identificado.</li>
      </ul>
      <h2>Tus derechos</h2>
      <p>Puedes editar o borrar tus valoraciones y críticas en cualquier momento, y solicitar la eliminación de tu cuenta.</p>
    </ProsePage>
  );
}

import type { Metadata } from "next";
import { ProsePage } from "@/components/prose-page";

export const metadata: Metadata = { title: "Normas de la comunidad" };

export default function RulesPage() {
  return (
    <ProsePage title="Normas de la comunidad">
      <p>Butaca funciona si las opiniones son honestas. Estas normas se aplican a críticas, comentarios, listas y perfiles.</p>
      <ul>
        <li>Opina sobre películas y cines, no sobre personas de la comunidad. Sin insultos, acoso ni discriminación.</li>
        <li>Marca los spoilers. Una crítica con detalles clave de la trama sin marcar puede ocultarse.</li>
        <li>Una cuenta por persona. Prohibido valorar con varias cuentas, comprar o coordinar votos.</li>
        <li>Valora lo que has visto. Las valoraciones de películas no estrenadas o no vistas pueden excluirse.</li>
        <li>Nada de publicidad, enlaces de spam ni contenido ilegal.</li>
      </ul>
      <p>
        Puedes denunciar cualquier contenido con el botón «Denunciar». El equipo de moderación puede ocultar o retirar contenido
        y suspender cuentas. Recibirás una notificación cuando revisemos tu denuncia.
      </p>
    </ProsePage>
  );
}

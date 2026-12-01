import type { MetadataRoute } from "next";
import { publicEnv } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/ajustes", "/notificaciones", "/api/", "/buscar", "/entrar", "/auth/"] }],
    sitemap: `${publicEnv.siteUrl}/sitemap.xml`,
  };
}

import type { Metadata, Viewport } from "next";
import { Big_Shoulders, Hanken_Grotesk } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { themeScript } from "@/lib/theme";
import { publicEnv } from "@/lib/env";

const marquee = Big_Shoulders({
  subsets: ["latin", "latin-ext"],
  weight: ["600", "700", "800"],
  variable: "--font-marquee",
  display: "swap",
});

const text = Hanken_Grotesk({
  subsets: ["latin", "latin-ext"],
  variable: "--font-text",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(publicEnv.siteUrl),
  title: {
    default: "Butaca · Críticas de cine y valoraciones de salas",
    template: "%s · Butaca",
  },
  description:
    "Descubre qué películas merecen la pena: cartelera en España, críticas de espectadores, puntuaciones por categoría, premios y valoraciones de cines.",
  applicationName: "Butaca",
  openGraph: { type: "website", locale: "es_ES", siteName: "Butaca" },
  twitter: { card: "summary_large_image" },
  alternates: { canonical: "/" },
};

export const viewport: Viewport = {
  themeColor: "#0b0c0e",
  colorScheme: "dark light",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" data-theme="dark" className={`${marquee.variable} ${text.variable}`} suppressHydrationWarning>
      <body className="min-h-dvh">
        <Script id="butaca-theme" strategy="beforeInteractive">
          {themeScript}
        </Script>
        <a
          href="#contenido"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-brass focus:px-4 focus:py-2 focus:text-on-brass"
        >
          Saltar al contenido
        </a>
        <SiteHeader />
        <main id="contenido">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}

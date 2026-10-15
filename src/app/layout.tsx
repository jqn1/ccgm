import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import { Toaster } from "@/components/ui/sonner";
import { SITE } from "@/lib/constants";
import { siteUrl } from "@/lib/site-url";

import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  return {
    // base para las URLs absolutas de canonical y Open Graph
    metadataBase: new URL(await siteUrl()),
    title: {
      default: `Catálogo · ${SITE.name}`,
      template: `%s · ${SITE.shortName}`,
    },
    description: SITE.description,
    applicationName: SITE.shortName,
    // vista previa al compartir el enlace (WhatsApp, Instagram, Facebook)
    openGraph: {
      type: "website",
      locale: "es_CL",
      siteName: SITE.name,
      title: `Catálogo · ${SITE.name}`,
      description: SITE.description,
    },
  };
}

export const viewport: Viewport = {
  themeColor: "#9a3412",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        {children}
        <Toaster richColors position="top-center" />
      </body>
    </html>
  );
}

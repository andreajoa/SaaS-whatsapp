import type { Metadata } from "next";
import { PaginaDoPais } from "@/components/site/PaginaDoPais";

export const metadata: Metadata = {
  title: { absolute: "CRM para WhatsApp Business en México" + " | Atenza" },
  description:
    "Coordina consultas, cotizaciones y seguimiento comercial con un CRM WhatsApp, agentes IA y atención humana.",
  alternates: {
    canonical: "/es/mexico",
    languages: {
      "pt-BR": "/",
      es: "/es",
      "es-MX": "/es/mexico",
    },
  },
  openGraph: {
    type: "website",
    title: "CRM para WhatsApp Business en México",
    description:
      "Coordina consultas, cotizaciones y seguimiento comercial con un CRM WhatsApp, agentes IA y atención humana.",
    url: "/es/mexico",
    locale: "es-MX",
    siteName: "Atenza",
  },
  robots: { index: true, follow: true },
};

export const dynamic = "force-dynamic";

export default async function Page() {
  return <PaginaDoPais slug="mexico" />;
}

import type { Metadata } from "next";
import Link from "next/link";

import { marcaDaSaida } from "@/lib/branding/saida";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: "Atenza · Brasil e América Latina" },
  robots: { index: false, follow: false },
};

/**
 * O aviso para quem chega de um país que o Atenza não atende.
 *
 * Desde 11/12/2026 o Atenza atende só o Brasil e a América Latina (México,
 * Colômbia, Chile, Peru e Argentina). Quem vem de outro país é mandado para cá
 * pela home, em vez de ver preços e um checkout que não são para ele.
 * Em inglês primeiro, porque é a língua de quase todo visitante de fora.
 */
export default async function ForaDaArea() {
  const marca = await marcaDaSaida(null);
  const blocos = [
    {
      lang: "en",
      titulo: `${marca.nome} serves Brazil and Latin America only.`,
      texto:
        "We currently serve businesses in Brazil, Mexico, Colombia, Chile, Peru and Argentina. Our plans and checkout aren't available in your country.",
    },
    {
      lang: "es",
      titulo: `${marca.nome} atiende solo a Brasil y América Latina.`,
      texto:
        "Hoy atendemos a negocios de Brasil, México, Colombia, Chile, Perú y Argentina. Nuestros planes no están disponibles en tu país.",
    },
    {
      lang: "pt-BR",
      titulo: `${marca.nome} atende só o Brasil e a América Latina.`,
      texto:
        "Hoje atendemos negócios do Brasil, México, Colômbia, Chile, Peru e Argentina. Nossos planos não estão disponíveis no seu país.",
    },
  ];
  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#14171C]">
      <div className="border-b-2 border-[#14171C] bg-[#14171C] px-6 py-2 font-mono text-xs tracking-wider text-[#FAF8F5] uppercase">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2 w-2 bg-[#FF6A13]" />
          {marca.nome} · Brasil · LATAM
        </span>
      </div>
      <main className="mx-auto max-w-3xl px-6 py-16">
        <div className="space-y-8">
          {blocos.map((b) => (
            <section
              key={b.lang}
              lang={b.lang}
              className="border-2 border-[#14171C] bg-white p-6 shadow-[5px_5px_0px_#14171C]"
            >
              <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{b.titulo}</h1>
              <p className="mt-3 text-base leading-relaxed text-[#383F4B]">{b.texto}</p>
            </section>
          ))}
        </div>
        <p className="mt-10 font-mono text-xs text-[#525965]">
          <Link href="/login" className="underline decoration-2 underline-offset-4 hover:text-[#FF6A13]">
            Login · Entrar
          </Link>
        </p>
      </main>
    </div>
  );
}

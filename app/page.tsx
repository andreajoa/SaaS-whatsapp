import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { HomeVoz } from "@/components/site/voz/HomeVoz";
import { instalacaoCobra } from "@/lib/billing/planos";
import { metadadosDaHome } from "@/lib/marketing/seo";
import { env } from "@/lib/env";
import { marcaDaSaida } from "@/lib/branding/saida";
import { MERCADOS, MERCADO_PADRAO, paisForaDaArea, type Mercado } from "@/lib/mercado/paises";
import { ehBotDeBusca, visitanteAtual } from "@/lib/mercado/visitante";
import { createClient, SESSION_COOKIE_NAME } from "@/lib/supabase/server";

// O mesmo interruptor da cobrança preserva o clone self-host sem vitrine de assinatura.
export const dynamic = "force-dynamic";

/** A linha de mercado da América Latina mostrada em `/es` a quem não é de um país da região. */
const MERCADO_LATAM: Mercado = MERCADOS.find((m) => m.pais === "MX") ?? MERCADO_PADRAO;

export async function generateMetadata({
  params,
}: { params?: Promise<{ idioma?: string }> } = {}): Promise<Metadata> {
  const marca = await marcaDaSaida(null);
  const escolhido = (await params)?.idioma;
  const idioma = escolhido === "es" ? "es" : "pt-BR";
  return metadadosDaHome(marca.nome, env.NEXT_PUBLIC_APP_URL, idioma);
}

/**
 * A home pública: Brasil em português e reais (`/`), América Latina em
 * espanhol e dólar (`/es`). Desde 11/12/2026 o Atenza atende só esses seis
 * países; quem chega de outro vai para o aviso em `/fora-da-area`.
 */
export default async function HomePage({ params }: { params?: Promise<{ idioma?: string }> } = {}) {
  if (!instalacaoCobra()) redirect("/app");
  const cookieStore = await import("next/headers").then((mod) => mod.cookies());
  const temCookieDeSessao = cookieStore
    .getAll()
    .some((c) => c.name === SESSION_COOKIE_NAME || c.name.startsWith(`${SESSION_COOKIE_NAME}.`));
  if (temCookieDeSessao) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) redirect("/app");
  }

  const [origem, marca] = await Promise.all([visitanteAtual(), marcaDaSaida(null)]);
  const h = await import("next/headers").then((mod) => mod.headers());
  if (!ehBotDeBusca(h.get("user-agent")) && paisForaDaArea(origem.pais)) {
    redirect("/fora-da-area");
  }

  const escolhido = (await params)?.idioma;
  const idioma = escolhido === "es" ? "es" : "pt-BR";
  const mercado: Mercado =
    idioma === "pt-BR"
      ? MERCADO_PADRAO
      : origem.mercado.idioma === "es"
        ? origem.mercado
        : MERCADO_LATAM;

  return <HomeVoz idioma={idioma} mercado={mercado} marca={marca.nome} />;
}

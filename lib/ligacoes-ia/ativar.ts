/**
 * Acompanha os pedidos de número em análise e liga a linha quando aprovada.
 *
 * Aprovada = o número existe em nome do cliente e já aponta para o motor de
 * voz. Ao ativar: (1) acrescenta o número e os minutos à assinatura do Stripe
 * do cliente, (2) manda o conhecimento da empresa (o site lido, os materiais)
 * para a IA da ligação usar, (3) marca a linha como ativa — a tela passa a
 * mostrar o número e os códigos de desvio.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { adicionarItemNaAssinatura, precoPorChave } from "@/lib/billing/stripe";
import { instalacaoCobra } from "@/lib/billing/planos";
import { enviarConhecimento, statusDoPedido, type ItemDeConhecimento } from "@/lib/channels/telefone-ia";
import { PLANOS_DE_LIGACAO } from "@/lib/ligacoes-ia/modos";
import { gravarEstadoDaLinha, lerEstadoDaLinha, type EstadoDaLinha } from "@/lib/ligacoes-ia/ligacoes";

export interface ResultadoDaVerificacao {
  emAnalise: number;
  ativadas: number;
  recusadas: number;
  falhas: string[];
}

/** O que a empresa já ensinou ao Atenza (site, materiais), em itens para a IA da ligação. */
export async function conhecimentoDaEmpresa(admin: SupabaseClient, orgId: string): Promise<ItemDeConhecimento[]> {
  const { data } = await admin
    .from("ai_chunks")
    .select("content, metadata")
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false })
    .limit(40);
  return ((data ?? []) as Array<{ content: string; metadata: Record<string, unknown> | null }>).map((c, i) => {
    const m = c.metadata ?? {};
    const titulo = typeof m.titulo === "string" && m.titulo ? m.titulo : `Informação ${i + 1}`;
    return {
      category: m.source_type === "site" ? "website" : "faq",
      title: titulo.slice(0, 140),
      content: c.content.slice(0, 1500),
      ...(typeof m.url === "string" ? { sourceUrl: m.url } : {}),
    };
  });
}

/**
 * Linha nova entra no plano Starter de ligações (100 ligações de 5 min =
 * 500 min/mês, número incluso). O item do plano é o que o upgrade troca depois.
 */
async function acrescentarNaAssinatura(admin: SupabaseClient, orgId: string, estado: EstadoDaLinha): Promise<string[]> {
  if (!instalacaoCobra()) return [];
  const { data } = await admin
    .from("org_subscriptions")
    .select("stripe_subscription_id")
    .eq("organization_id", orgId)
    .maybeSingle();
  const subscriptionId = (data as { stripe_subscription_id?: string | null } | null)?.stripe_subscription_id;
  if (!subscriptionId) throw new Error("organização sem assinatura no Stripe");
  const precoPlano = await precoPorChave(PLANOS_DE_LIGACAO.starter.chaveDePreco);
  if (!precoPlano) throw new Error("preço do plano Starter de ligações não encontrado no Stripe");
  const itemPlano = await adicionarItemNaAssinatura({
    subscriptionId,
    priceId: precoPlano,
    medido: false,
    idempotencyKey: `linha-ia-plano-${orgId}-${estado.pedidoId}`,
  });
  return [itemPlano];
}

export async function verificarPedidos(
  admin: SupabaseClient,
  deps: {
    status?: typeof statusDoPedido;
    cobrar?: typeof acrescentarNaAssinatura;
    ensinar?: typeof enviarConhecimento;
  } = {},
): Promise<ResultadoDaVerificacao> {
  const status = deps.status ?? statusDoPedido;
  const cobrar = deps.cobrar ?? acrescentarNaAssinatura;
  const ensinar = deps.ensinar ?? enviarConhecimento;
  const out: ResultadoDaVerificacao = { emAnalise: 0, ativadas: 0, recusadas: 0, falhas: [] };

  const { data: orgs, error } = await admin
    .from("organizations")
    .select("id, settings")
    .not("settings->ligacoes_ia", "is", null);
  if (error) throw new Error(error.message);

  for (const org of orgs ?? []) {
    const orgId = org.id as string;
    const estado = lerEstadoDaLinha(org.settings);
    if (!estado || estado.status !== "em_analise") continue;
    out.emAnalise++;
    try {
      const r = await status(estado.pedidoId, orgId);
      if (!r.ok) {
        out.falhas.push(`${orgId}: ${r.erro ?? "sem resposta"}`);
        continue;
      }
      if (r.status === "success") {
        const itens = await cobrar(admin, orgId, estado);
        const conhecimento = await conhecimentoDaEmpresa(admin, orgId);
        if (conhecimento.length > 0) await ensinar(orgId, conhecimento).catch(() => undefined);
        await gravarEstadoDaLinha(orgId, {
          ...estado,
          status: "ativa",
          numero: r.numero ?? estado.numero,
          ativadaEm: new Date().toISOString(),
          itensDaAssinatura: itens,
          plano: "starter",
          itemDoPlano: itens[0] ?? null,
          saldoCentavos: estado.saldoCentavos ?? 0,
          motivo: null,
        });
        out.ativadas++;
      } else if (r.status === "failure") {
        await gravarEstadoDaLinha(orgId, {
          ...estado,
          status: "recusada",
          motivo: r.requisitos || "A operadora não aprovou os documentos.",
        });
        out.recusadas++;
      }
    } catch (err) {
      out.falhas.push(`${orgId}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  return out;
}

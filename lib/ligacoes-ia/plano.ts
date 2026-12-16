/**
 * Troca de plano de ligações (só para cima) e recarga de saldo por Pix.
 *
 * Upgrade: o item do plano na assinatura troca de preço e o Stripe cobra na
 * hora a diferença dos dias que faltam. Os minutos do plano novo valem já no
 * ciclo atual — o consumo do mês continua contando do mesmo ponto.
 * Linha antiga (número + minuto avulso): entra no plano e sai do medidor.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { instalacaoCobra } from "@/lib/billing/planos";
import {
  adicionarItemNaAssinatura,
  criarCheckoutDeRecarga,
  precoPorChave,
  removerItemDaAssinatura,
  trocarPrecoDoItem,
} from "@/lib/billing/stripe";
import { gravarEstadoDaLinha, lerEstadoDaLinha } from "@/lib/ligacoes-ia/ligacoes";
import {
  ORDEM_DOS_PLANOS_DE_LIGACAO,
  PLANOS_DE_LIGACAO,
  RECARGA_MAXIMA,
  RECARGA_MINIMA,
  type PlanoDeLigacaoId,
} from "@/lib/ligacoes-ia/modos";

export class ErroDoPlano extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

export function podeTrocar(atual: PlanoDeLigacaoId | null | undefined, novo: PlanoDeLigacaoId): boolean {
  if (!atual) return true;
  return ORDEM_DOS_PLANOS_DE_LIGACAO.indexOf(novo) > ORDEM_DOS_PLANOS_DE_LIGACAO.indexOf(atual);
}

async function assinaturaDa(admin: SupabaseClient, orgId: string): Promise<{ subscriptionId: string | null; customerId: string | null }> {
  const { data } = await admin
    .from("org_subscriptions")
    .select("stripe_subscription_id, stripe_customer_id")
    .eq("organization_id", orgId)
    .maybeSingle();
  const d = data as { stripe_subscription_id?: string | null; stripe_customer_id?: string | null } | null;
  return { subscriptionId: d?.stripe_subscription_id ?? null, customerId: d?.stripe_customer_id ?? null };
}

export async function escolherPlano(
  admin: SupabaseClient,
  orgId: string,
  novo: PlanoDeLigacaoId,
): Promise<{ plano: PlanoDeLigacaoId }> {
  const { data: org, error } = await admin.from("organizations").select("settings").eq("id", orgId).maybeSingle();
  if (error) throw new Error(error.message);
  const estado = lerEstadoDaLinha(org?.settings);
  if (!estado || estado.status !== "ativa") throw new ErroDoPlano("A linha ainda não está ativa.", 409);
  if (!podeTrocar(estado.plano, novo)) {
    throw new ErroDoPlano("Aqui dá para subir de plano. Para descer, fale com a gente pelo suporte.", 409);
  }
  let itemDoPlano = estado.itemDoPlano ?? null;
  let itens = estado.itensDaAssinatura;
  if (instalacaoCobra()) {
    const preco = await precoPorChave(PLANOS_DE_LIGACAO[novo].chaveDePreco);
    if (!preco) throw new ErroDoPlano("Preço do plano não encontrado. Tente de novo em instantes.", 503);
    if (itemDoPlano) {
      await trocarPrecoDoItem({ itemId: itemDoPlano, priceId: preco, idempotencyKey: `plano-ligacoes-${orgId}-${itemDoPlano}-${novo}` });
    } else {
      const { subscriptionId } = await assinaturaDa(admin, orgId);
      if (!subscriptionId) throw new ErroDoPlano("Sua empresa ainda não tem assinatura ativa.", 409);
      itemDoPlano = await adicionarItemNaAssinatura({
        subscriptionId,
        priceId: preco,
        medido: false,
        idempotencyKey: `plano-ligacoes-${orgId}-${novo}-novo`,
      });
      // Linha antiga: o número e o minuto avulso passam a estar dentro do plano.
      for (const antigo of itens) await removerItemDaAssinatura(antigo).catch(() => undefined);
      itens = [itemDoPlano];
    }
  }
  await gravarEstadoDaLinha(orgId, { ...estado, plano: novo, itemDoPlano, itensDaAssinatura: itens });
  return { plano: novo };
}

export function validarRecarga(reais: unknown): number | null {
  const v = typeof reais === "number" ? reais : Number(reais);
  if (!Number.isFinite(v) || v < RECARGA_MINIMA || v > RECARGA_MAXIMA) return null;
  return Math.round(v * 100);
}

export async function iniciarRecarga(
  admin: SupabaseClient,
  orgId: string,
  params: { reais: unknown; email: string; returnUrl: string },
): Promise<{ url: string }> {
  if (!instalacaoCobra()) throw new ErroDoPlano("Esta instalação não cobra recargas.", 404);
  const centavos = validarRecarga(params.reais);
  if (centavos === null) throw new ErroDoPlano("Escolha um valor entre R$ 20 e R$ 2.000.");
  const { data: org } = await admin.from("organizations").select("settings").eq("id", orgId).maybeSingle();
  const estado = lerEstadoDaLinha(org?.settings);
  if (!estado || estado.status !== "ativa") throw new ErroDoPlano("A linha ainda não está ativa.", 409);
  const { customerId } = await assinaturaDa(admin, orgId);
  const sessao = await criarCheckoutDeRecarga({
    organizationId: orgId,
    centavos,
    customerId,
    email: params.email,
    returnUrl: params.returnUrl,
    idempotencyKey: `recarga-${orgId}-${centavos}-${Math.floor(Date.now() / 60_000)}`,
  });
  if (!sessao.url) throw new ErroDoPlano("Não foi possível abrir o pagamento.", 502);
  return { url: sessao.url };
}

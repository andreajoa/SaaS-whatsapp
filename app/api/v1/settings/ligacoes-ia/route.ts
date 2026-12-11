import { requireSupportWrite } from "@/lib/impersonate/support";
/**
 * Ligações atendidas pela IA (opcional).
 *
 * GET    — estado da linha, preço e códigos de desvio.
 * POST   — multipart: aceite do preço + dados + documentos do PRÓPRIO cliente.
 *          Os arquivos vão direto para o motor de voz (que registra o número
 *          na operadora); nada fica guardado no Atenza.
 * DELETE — cancela a linha: devolve o número e tira o custo da assinatura.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { ok, fail } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { instalacaoCobra } from "@/lib/billing/planos";
import { removerItemDaAssinatura } from "@/lib/billing/stripe";
import { cancelarLinha, enviarCadastro, motorDeVozConfigurado } from "@/lib/channels/telefone-ia";
import { traduzir } from "@/lib/i18n/dicionario";
import {
  DDDS,
  PRECO,
  codigosDeDesvio,
  gravarEstadoDaLinha,
  lerEstadoDaLinha,
  numeroLegivel,
} from "@/lib/ligacoes-ia/ligacoes";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

async function settingsDa(orgId: string): Promise<unknown> {
  const admin = createAdminClient();
  const { data, error } = await admin.from("organizations").select("settings").eq("id", orgId).maybeSingle();
  if (error) throw new Error(error.message);
  return data?.settings ?? null;
}

export async function GET(_req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "settings_ligacoes_ia" });
  if (!authz.ok) return authz.response;
  try {
    const estado = lerEstadoDaLinha(await settingsDa(authz.org.orgId));
    return ok(
      {
        disponivel: motorDeVozConfigurado(),
        preco: PRECO.BRL,
        ddds: DDDS,
        linha: estado
          ? {
              status: estado.status,
              numero: estado.numero,
              numeroLegivel: numeroLegivel(estado.numero),
              motivo: estado.motivo,
              enviadoEm: estado.enviadoEm,
              ativadaEm: estado.ativadaEm,
              codigos: estado.status === "ativa" ? codigosDeDesvio(estado.numero) : [],
            }
          : null,
      },
      { requestId },
    );
  } catch (err) {
    return fail("internal_error", err instanceof Error ? err.message : "erro", 500, { requestId });
  }
}

export async function POST(req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;
  const requestId = randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "settings_ligacoes_ia" });
  if (!authz.ok) return authz.response;
  const { user, org } = authz;
  const t = (s: string) => traduzir(s, user.idioma);

  if (!motorDeVozConfigurado()) {
    return fail("unprocessable_entity", t("Ligações com IA ainda não estão disponíveis nesta instalação."), 422, { requestId });
  }
  const atual = lerEstadoDaLinha(await settingsDa(org.orgId));
  if (atual && (atual.status === "em_analise" || atual.status === "ativa")) {
    return fail("conflict", t("Você já tem um número em análise ou ativo."), 409, { requestId });
  }

  if (instalacaoCobra()) {
    const admin = createAdminClient();
    const { data: assinatura } = await admin
      .from("org_subscriptions")
      .select("status, stripe_subscription_id")
      .eq("organization_id", org.orgId)
      .maybeSingle();
    const a = assinatura as { status?: string; stripe_subscription_id?: string | null } | null;
    if (!a?.stripe_subscription_id || !["active", "trialing"].includes(String(a.status))) {
      return fail(
        "payment_required",
        t("Para ativar as ligações, assine um plano primeiro. O custo do número e dos minutos entra na mesma fatura."),
        402,
        { requestId },
      );
    }
  }

  const entrada = await req.formData().catch(() => null);
  if (!entrada) return fail("validation_failed", t("Formulário inválido."), 400, { requestId });
  if (entrada.get("aceitoPreco") !== "sim") {
    return fail("validation_failed", t("Confirme que você leu o preço antes de enviar."), 422, { requestId });
  }

  // O orgId vem da SESSÃO, nunca do formulário.
  const form = new FormData();
  for (const [k, v] of entrada.entries()) {
    if (k === "orgId" || k === "aceitoPreco") continue;
    form.append(k, v);
  }
  form.append("orgId", org.orgId);

  let r;
  try {
    r = await enviarCadastro(form);
  } catch {
    return fail("unprocessable_entity", t("Não consegui falar com o serviço de ligações agora. Tente de novo em alguns minutos."), 502, { requestId });
  }
  if (!r.ok || !r.pedidoId || !r.numero) {
    return fail("unprocessable_entity", r.erro ? `${t("Não deu certo:")} ${r.erro}` : t("Não deu certo. Confira os dados e os arquivos."), 422, { requestId });
  }

  const agora = new Date().toISOString();
  const admin = createAdminClient();
  await gravarEstadoDaLinha(admin, org.orgId, {
    status: "em_analise",
    tipo: entrada.get("tipo") === "pessoa" ? "pessoa" : "empresa",
    ddd: r.numero.replace(/^\+55/, "").slice(0, 2),
    numero: r.numero,
    pedidoId: r.pedidoId,
    grupoId: r.grupoId ?? null,
    motivo: null,
    enviadoEm: agora,
    ativadaEm: null,
    precoAceitoEm: agora,
    itensDaAssinatura: [],
  });

  void audit({
    action: "settings.ligacoes_ia_changed",
    actorUserId: user.id,
    organizationId: org.orgId,
    resourceType: "organization",
    resourceId: org.orgId,
    requestId,
    metadata: { acao: "pedido_enviado", numero: r.numero },
  });
  return ok({ status: "em_analise", numero: r.numero, numeroLegivel: numeroLegivel(r.numero) }, { requestId });
}

export async function DELETE(_req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;
  const requestId = randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "settings_ligacoes_ia" });
  if (!authz.ok) return authz.response;
  const { user, org } = authz;
  const t = (s: string) => traduzir(s, user.idioma);

  const estado = lerEstadoDaLinha(await settingsDa(org.orgId));
  if (!estado || estado.status === "cancelada") return ok({ status: "cancelada" }, { requestId });

  const r = await cancelarLinha(org.orgId, estado.numero).catch(() => ({ ok: false, erro: "sem resposta" }));
  if (!r.ok && estado.status === "ativa") {
    return fail("unprocessable_entity", t("Não consegui devolver o número agora. Tente de novo em alguns minutos."), 502, { requestId });
  }
  for (const item of estado.itensDaAssinatura) {
    await removerItemDaAssinatura(item).catch(() => undefined);
  }
  const admin = createAdminClient();
  await gravarEstadoDaLinha(admin, org.orgId, { ...estado, status: "cancelada", itensDaAssinatura: [] });
  void audit({
    action: "settings.ligacoes_ia_changed",
    actorUserId: user.id,
    organizationId: org.orgId,
    resourceType: "organization",
    resourceId: org.orgId,
    requestId,
    metadata: { acao: "cancelada", numero: estado.numero },
  });
  return ok({ status: "cancelada" }, { requestId });
}

import { requireSupportWrite } from "@/lib/impersonate/support";
/**
 * Ligações atendidas pela IA (opcional).
 *
 * GET    — estado da linha, preço e códigos de desvio.
 * POST   — multipart: aceite do preço + dados + documentos do PRÓPRIO cliente.
 *          Os arquivos vão direto para o motor de voz (que registra o número
 *          na operadora); nada fica guardado no Atenza.
 * PATCH  — JSON: como a linha atende (uso, modo, toque, celular) e o
 *          atendimento especial por período. Vai primeiro ao motor de voz;
 *          só grava aqui depois que o motor aceitou.
 * DELETE — cancela a linha: devolve o número e tira o custo da assinatura.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { ok, fail } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { instalacaoCobra } from "@/lib/billing/planos";
import { removerItemDaAssinatura } from "@/lib/billing/stripe";
import { cancelarLinha, enviarCadastro, enviarConfiguracao, motorDeVozConfigurado } from "@/lib/channels/telefone-ia";
import { traduzir } from "@/lib/i18n/dicionario";
import {
  DDDS,
  PRECO,
  celularE164,
  codigosDeDesvio,
  configParaOMotor,
  gravarEstadoDaLinha,
  lerEstadoDaLinha,
  numeroLegivel,
  situacaoDoEspecial,
  validarEspecial,
  type EstadoDaLinha,
} from "@/lib/ligacoes-ia/ligacoes";
import { atendeCurto, fimDoCiclo } from "@/lib/ligacoes-ia/consumo";
import { MINUTO_EXTRA_CENTAVOS, PLANOS_DE_LIGACAO, RECARGAS_PIX, resumoDoUso, usoDoCicloAtual } from "@/lib/ligacoes-ia/modos";
import { ultimasLigacoes, type UltimaLigacao } from "@/lib/ligacoes-ia/historico";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

async function settingsDa(orgId: string): Promise<unknown> {
  const admin = createAdminClient();
  const { data, error } = await admin.from("organizations").select("settings").eq("id", orgId).maybeSingle();
  if (error) throw new Error(error.message);
  return data?.settings ?? null;
}

/**
 * As últimas ligações que a IA atendeu, juntando as fichas dos contatos que têm
 * ligação (`source_metadata.ligacoes_ia`). Falhar aqui não derruba a tela da
 * linha: a lista vem vazia e o resto continua.
 */
async function ultimasDa(orgId: string): Promise<UltimaLigacao[]> {
  const { data, error } = await createAdminClient()
    .from("contacts")
    .select("id, name, display_name, phone_number, ligacoes:source_metadata->ligacoes_ia")
    .eq("organization_id", orgId)
    .eq("is_anonymized", false)
    .not("source_metadata->ligacoes_ia", "is", null)
    .order("last_activity_at", { ascending: false, nullsFirst: false })
    .limit(40);
  if (error || !data) return [];
  return ultimasLigacoes(data as Parameters<typeof ultimasLigacoes>[0], 20);
}

export async function GET(_req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "settings_ligacoes_ia" });
  if (!authz.ok) return authz.response;
  try {
    const estado = lerEstadoDaLinha(await settingsDa(authz.org.orgId));
    let plano = null;
    if (estado?.status === "ativa" && estado.plano) {
      const ate = await fimDoCiclo(createAdminClient(), authz.org.orgId);
      const uso = usoDoCicloAtual(estado.consumo, ate);
      plano = {
        ...resumoDoUso(estado.plano, uso, estado.saldoCentavos ?? 0),
        ate,
        ligacoesNoMes: uso.ligacoes,
        maiorLigacaoMin: uso.maiorLigacaoMin,
        minutosDono: uso.minutosDono,
        dividaCentavos: estado.dividaCentavos ?? 0,
        atendeCurto: atendeCurto(estado),
      };
    }
    return ok(
      {
        disponivel: motorDeVozConfigurado(),
        preco: PRECO.BRL,
        planos: Object.values(PLANOS_DE_LIGACAO),
        minutoExtraCentavos: MINUTO_EXTRA_CENTAVOS,
        recargas: RECARGAS_PIX,
        plano,
        ultimas: estado?.status === "ativa" ? await ultimasDa(authz.org.orgId) : [],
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
              uso: estado.uso ?? "desvio",
              modo: estado.modo ?? null,
              segundos: estado.segundos ?? 20,
              celular: estado.celular ?? null,
              especial: estado.especial && situacaoDoEspecial(estado.especial) !== "encerrado" ? estado.especial : null,
              situacaoDoEspecial: situacaoDoEspecial(estado.especial),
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
  await gravarEstadoDaLinha(org.orgId, {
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

interface PedidoDeConfiguracao {
  uso?: unknown;
  modo?: unknown;
  segundos?: unknown;
  celular?: unknown;
  especial?: { recado?: unknown; inicio?: unknown; fim?: unknown } | null;
  encerrarEspecial?: unknown;
}

export async function PATCH(req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;
  const requestId = randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "settings_ligacoes_ia" });
  if (!authz.ok) return authz.response;
  const { user, org } = authz;
  const t = (s: string) => traduzir(s, user.idioma);

  const atual = lerEstadoDaLinha(await settingsDa(org.orgId));
  if (!atual || atual.status !== "ativa") {
    return fail("conflict", t("A linha ainda não está ativa."), 409, { requestId });
  }
  const b = (await req.json().catch(() => null)) as PedidoDeConfiguracao | null;
  if (!b || typeof b !== "object") return fail("validation_failed", t("Pedido inválido."), 400, { requestId });

  const novo: EstadoDaLinha = { ...atual };
  if (b.uso !== undefined) {
    if (b.uso !== "desvio" && b.uso !== "so_numero") return fail("validation_failed", t("Pedido inválido."), 422, { requestId });
    novo.uso = b.uso;
  }
  if (b.modo !== undefined) {
    if (b.modo !== "toca_primeiro" && b.modo !== "ia_atende_tudo" && b.modo !== "desligado") {
      return fail("validation_failed", t("Pedido inválido."), 422, { requestId });
    }
    novo.modo = b.modo;
  }
  if (b.segundos !== undefined) {
    if (b.segundos !== 15 && b.segundos !== 20) return fail("validation_failed", t("Pedido inválido."), 422, { requestId });
    novo.segundos = b.segundos;
  }
  if (b.celular !== undefined) {
    const cel = b.celular === null || b.celular === "" ? null : celularE164(String(b.celular));
    if (b.celular && !cel) return fail("validation_failed", t("Celular inválido. Use DDD + número, por exemplo (11) 99999-8888."), 422, { requestId });
    if (cel && cel === atual.numero) return fail("validation_failed", t("Coloque o seu celular, não o número da IA."), 422, { requestId });
    novo.celular = cel;
  }
  if (novo.uso === "so_numero" && novo.modo === "toca_primeiro" && !novo.celular) {
    return fail("validation_failed", t("Informe o celular que deve tocar primeiro."), 422, { requestId });
  }
  if (b.encerrarEspecial === true) {
    novo.especial = null;
  } else if (b.especial !== undefined && b.especial !== null) {
    const e = {
      recado: typeof b.especial.recado === "string" ? b.especial.recado.trim() : "",
      inicio: typeof b.especial.inicio === "string" ? b.especial.inicio : "",
      fim: typeof b.especial.fim === "string" ? b.especial.fim : "",
    };
    const problema = validarEspecial(e);
    if (problema) return fail("validation_failed", t(problema), 422, { requestId });
    novo.especial = { recado: e.recado, inicio: new Date(e.inicio).toISOString(), fim: new Date(e.fim).toISOString() };
  }

  const r = await enviarConfiguracao(org.orgId, atual.numero, configParaOMotor(novo)).catch(() => ({ ok: false, erro: "sem resposta" }));
  if (!r.ok) {
    return fail("unprocessable_entity", t("Não consegui salvar no serviço de ligações agora. Tente de novo em alguns minutos."), 502, { requestId });
  }
  await gravarEstadoDaLinha(org.orgId, novo);
  void audit({
    action: "settings.ligacoes_ia_changed",
    actorUserId: user.id,
    organizationId: org.orgId,
    resourceType: "organization",
    resourceId: org.orgId,
    requestId,
    metadata: {
      acao: "configurada",
      uso: novo.uso,
      modo: novo.modo,
      segundos: novo.segundos,
      especial: novo.especial ? { inicio: novo.especial.inicio, fim: novo.especial.fim } : null,
    },
  });
  return ok({ ok: true }, { requestId });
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
  await gravarEstadoDaLinha(org.orgId, { ...estado, status: "cancelada", itensDaAssinatura: [] });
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

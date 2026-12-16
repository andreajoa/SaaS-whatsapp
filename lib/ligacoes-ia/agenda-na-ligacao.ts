/**
 * A IA do TELEFONE marca horário na agenda do Atenza — a mesma agenda em que a
 * IA do WhatsApp marca.
 *
 * O motor de voz chama `/api/v1/webhooks/ligacao-ia/agenda` com três ações:
 *   - `atendimentos` → o que a empresa atende (= `crm_list_event_types`);
 *   - `horarios`     → horários livres de um atendimento (= `crm_find_free_slots`);
 *   - `marcar`       → marca o horário escolhido (= `crm_book_appointment`).
 *
 * ⚠️ NÃO HÁ LÓGICA DE AGENDA AQUI. As três ações chamam os MESMOS handlers das
 * ferramentas da IA do WhatsApp: jornada, folgas, agenda externa, conflito de
 * horário e tipo que exige confirmação valem igual nos dois canais. Uma cópia
 * aqui iria divergir na primeira mudança da agenda.
 *
 * Quem será atendido é achado (ou criado) pelo TELEFONE da ligação, no mesmo
 * formato em que `registrarLigacao` acha o contato depois — o compromisso e o
 * resumo da ligação caem na mesma ficha.
 *
 * Só responde para organização com a linha de ligações ATIVA.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { lerEstadoDaLinha, telefoneDeQuemLigou } from "@/lib/ligacoes-ia/ligacoes";
import { crmBookAppointment, crmFindFreeSlots, crmListEventTypes } from "@/lib/mcp/tools/agendamento";
import type { McpContext } from "@/lib/mcp/types";
import { rotuloLocal } from "@/lib/tempo/agora";

export const pedidoDaAgenda = z.discriminatedUnion("acao", [
  z.object({ orgId: z.string().uuid(), acao: z.literal("atendimentos") }),
  z.object({
    orgId: z.string().uuid(),
    acao: z.literal("horarios"),
    atendimento: z.string().min(1).max(120),
    dia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    dias_a_frente: z.number().int().min(1).max(31).optional(),
  }),
  z.object({
    orgId: z.string().uuid(),
    acao: z.literal("marcar"),
    atendimento: z.string().min(1).max(120),
    inicio: z.string().datetime({ offset: true }),
    nome: z.string().max(120).default(""),
    telefone: z.string().max(40).default(""),
    observacao: z.string().max(1000).default(""),
    gravacao: z.string().uuid().optional(),
  }),
]);
export type PedidoDaAgenda = z.infer<typeof pedidoDaAgenda>;

/** Quem fala com a agenda: a IA do telefone, sem token MCP de pessoa. */
function contexto(admin: SupabaseClient, orgId: string, requestId: string): McpContext {
  return {
    organizationId: orgId,
    role: "ai_operator",
    // Sem `agent_id`: não há linha em `ai_agents` para a IA do telefone, e a
    // atividade vira "do sistema" em vez de cair na FK (ver `Actor`).
    actor: { type: "ai_agent", id: "ligacao-ia", role: "ai_operator" },
    apiTokenId: "ligacao-ia",
    requestId,
    supabase: admin,
  };
}

/**
 * Número que a pessoa DITOU sem DDI (10 ou 11 dígitos) é do Brasil. Número que
 * já vem com "+" (o da própria ligação) fica como está: "+1 315 597 0553" tem
 * 11 dígitos e virava "+55 13155970553" — contato errado (teste real, 16/12).
 */
export function telefoneParaAgenda(bruto: string): string | null {
  const t = (bruto ?? "").trim();
  const d = t.replace(/\D/g, "");
  if (!t.startsWith("+") && (d.length === 10 || d.length === 11)) return telefoneDeQuemLigou(`55${d}`);
  return telefoneDeQuemLigou(d);
}

async function contatoPeloTelefone(
  admin: SupabaseClient,
  orgId: string,
  telefone: string,
  nome: string,
): Promise<string> {
  const { data: existente, error } = await admin
    .from("contacts")
    .select("id, name, display_name")
    .eq("organization_id", orgId)
    .eq("phone_number", telefone)
    .is("is_merged_into", null)
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (existente) {
    // Contato sem nome ganha o nome que a pessoa disse; nome salvo não é trocado.
    const jaTemNome = [existente.display_name, existente.name].some((v) => typeof v === "string" && v.trim() !== "");
    if (nome && !jaTemNome) {
      await admin.from("contacts").update({ name: nome, display_name: nome }).eq("id", existente.id).eq("organization_id", orgId);
    }
    return existente.id as string;
  }
  const { data: novo, error: erroNovo } = await admin
    .from("contacts")
    .insert({
      organization_id: orgId,
      phone_number: telefone,
      name: nome || null,
      display_name: nome || null,
      source: "ligacao_ia",
      source_metadata: {},
    })
    .select("id")
    .single();
  if (erroNovo) throw new Error(erroNovo.message);
  return novo.id as string;
}

export async function agendaNaLigacao(
  admin: SupabaseClient,
  p: PedidoDaAgenda,
  requestId: string,
  deps: {
    tipos?: typeof crmListEventTypes.handler;
    horarios?: typeof crmFindFreeSlots.handler;
    marcar?: typeof crmBookAppointment.handler;
  } = {},
): Promise<Record<string, unknown>> {
  const { data: org, error } = await admin.from("organizations").select("settings").eq("id", p.orgId).maybeSingle();
  if (error) throw new Error(error.message);
  const linha = org ? lerEstadoDaLinha(org.settings) : null;
  if (!linha || linha.status !== "ativa") {
    return { ok: false, mensagem: "A agenda não está disponível por telefone. Anote o pedido e diga que a equipe confirma." };
  }
  const ctx = contexto(admin, p.orgId, requestId);

  if (p.acao === "atendimentos") {
    const r = (await (deps.tipos ?? crmListEventTypes.handler)({}, ctx)) as Record<string, unknown>;
    return { ok: true, ...r };
  }

  if (p.acao === "horarios") {
    const r = (await (deps.horarios ?? crmFindFreeSlots.handler)(
      {
        event_type_slug: p.atendimento,
        ...(p.dia ? { dia: p.dia } : { dias_a_frente: p.dias_a_frente ?? 7 }),
        limite: 6,
      },
      ctx,
    )) as { horarios?: Array<{ inicio: string; quando: string }>; [k: string]: unknown };
    // Ao telefone basta falar o horário: `fim` e os campos técnicos só pesariam no turno.
    return {
      ok: true,
      horarios: (r.horarios ?? []).map((h) => ({ inicio: h.inicio, quando: h.quando })),
      ha_mais: r.ha_mais ?? false,
      ...(r.publicou_horarios === false
        ? { mensagem: "Ninguém publicou horários para este atendimento: anote o pedido e diga que a equipe confirma." }
        : {}),
      ...(typeof r.mensagem === "string" ? { mensagem: r.mensagem } : {}),
      ...(r.fuso_suposto ? { fuso_suposto: true } : {}),
    };
  }

  const telefone = telefoneParaAgenda(p.telefone);
  if (!telefone) {
    return { ok: false, marcado: false, mensagem: "Preciso de um telefone para marcar. Peça o número com DDD e tente de novo." };
  }
  const nome = p.nome.trim().slice(0, 120);
  const contactId = await contatoPeloTelefone(admin, p.orgId, telefone, nome);
  const notas = ["Marcado pela IA durante a ligação.", p.observacao.trim()].filter(Boolean).join(" ");
  const r = (await (deps.marcar ?? crmBookAppointment.handler)(
    { event_type_slug: p.atendimento, starts_at: p.inicio, contact_id: contactId, notes: notas.slice(0, 2000) },
    ctx,
  )) as { marcado?: boolean; compromisso?: Record<string, unknown>; motivo?: string; mensagem?: string };
  if (!r.marcado) {
    return { ok: false, marcado: false, ...(r.motivo ? { motivo: r.motivo } : {}), mensagem: r.mensagem ?? "Não consegui marcar. Ofereça outro horário com ver_horarios." };
  }
  const c = r.compromisso ?? {};
  const inicio = typeof c.starts_at === "string" ? new Date(c.starts_at) : new Date(p.inicio);
  const fuso = typeof c.time_zone === "string" ? c.time_zone : "America/Sao_Paulo";
  const pendente = c.status === "pending";
  return {
    ok: true,
    marcado: true,
    quando: rotuloLocal(inicio, fuso),
    ...(pendente
      ? { aguardando_confirmacao: true, mensagem: "O horário ficou reservado aguardando a confirmação da equipe. Diga isso à pessoa, sem prometer que está confirmado." }
      : {}),
  };
}

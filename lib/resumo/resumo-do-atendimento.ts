/**
 * RESUMO DE CADA ATENDIMENTO, NO WHATSAPP DO DONO.
 *
 * A IA atende sozinha; o dono não está olhando o painel. Sem isto, "quem
 * escreveu hoje e o que queria" só aparece para quem abre a caixa de entrada —
 * e o cliente que pediu orçamento às 22h esfria antes de alguém ligar.
 *
 * Quando uma conversa que a IA atendeu fica parada por um tempo (a pessoa
 * parou de escrever), este módulo:
 *   1. pede à IA um resumo curto e estruturado (quem, o que queria, próximo passo);
 *   2. grava o resumo como NOTA INTERNA da conversa (aparece no painel, nunca
 *      vai ao cliente);
 *   3. manda o resumo para o WhatsApp pessoal do dono, saindo do número do
 *      Atenza, por um template de utilidade aprovado pela Meta — o único jeito
 *      de chegar mesmo quando o dono não escreveu para o Atenza nas últimas 24 h.
 *
 * A nota é também a trava de "já resumido": existe nota da IA depois da última
 * mensagem → nada a fazer. Se a pessoa voltar a escrever amanhã, a conversa
 * ganha mensagem nova e, parada de novo, ganha um resumo novo.
 */
import { generateObject } from "ai";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { resolveLanguageModel } from "@/lib/ai/gateway";
import { logger } from "@/lib/logger";

/** Quem assina a nota interna. O painel mostra este nome como autor. */
export const AUTOR_DA_NOTA = "Resumo da IA";
/** Template aprovado na conta WhatsApp do Atenza (pt_BR e es). */
export const TEMPLATE_DO_RESUMO = "resumo_atendimento_ia";
/** Conta Zernio da linha oficial (+1 315 597-0553), dona do template acima. */
const LINHA_PADRAO = "6b1c5754c99704d2808c15c1";

/** Parada há pelo menos isto = a pessoa terminou de falar. */
export const PARADA_MINIMA_MS = 15 * 60_000;
/** Conversa parada há mais que isto não ganha resumo atrasado (deploy, fila). */
export const PARADA_MAXIMA_MS = 6 * 60 * 60_000;
const MAX_POR_RODADA = 20;

export interface ConfigDoResumo {
  ativo: boolean;
  /** E.164, com +. */
  numero: string;
}

/** Lê `organizations.settings.resumo_whatsapp`, tolerante a lixo. */
export function lerConfigDoResumo(settings: unknown): ConfigDoResumo | null {
  const s = (settings ?? {}) as { resumo_whatsapp?: { ativo?: unknown; numero?: unknown } };
  const r = s.resumo_whatsapp;
  if (!r || r.ativo !== true || typeof r.numero !== "string") return null;
  const numero = normalizarNumeroDoDono(r.numero);
  return numero ? { ativo: true, numero } : null;
}

/**
 * O número pessoal do dono em E.164. Aceita "(11) 99999-8888" (Brasil por
 * padrão) e qualquer país com "+".
 */
export function normalizarNumeroDoDono(bruto: string): string | null {
  const t = bruto.trim();
  const digitos = t.replace(/\D/g, "");
  if (t.startsWith("+")) return /^\d{8,15}$/.test(digitos) ? `+${digitos}` : null;
  if (digitos.length === 10 || digitos.length === 11) return `+55${digitos}`;
  if ((digitos.length === 12 || digitos.length === 13) && digitos.startsWith("55")) return `+${digitos}`;
  return null;
}

export const esquemaDoResumo = z.object({
  nome: z.string().describe("Nome da pessoa, se ela disse; senão 'Não informou'"),
  o_que_queria: z.string().describe("Em uma frase curta, o que a pessoa queria"),
  dados_importantes: z
    .array(z.string())
    .describe("Fatos úteis que a pessoa deu: data, endereço, valor, produto, e-mail. Vazio se nada"),
  proximo_passo: z.string().describe("Em uma frase, o que o dono deve fazer agora"),
  urgente: z.boolean().describe("true se a pessoa pediu urgência ou há risco de perder o cliente"),
});
export type Resumo = z.infer<typeof esquemaDoResumo>;

interface Mensagem {
  direction: string;
  body: string | null;
  media_derived_text: string | null;
  type: string;
  sent_via: string;
  created_at: string;
}

/** A conversa como texto corrido para o modelo, com o áudio já transcrito. */
export function transcricao(mensagens: Mensagem[]): string {
  return mensagens
    .map((m) => {
      const quem = m.direction === "inbound" ? "Cliente" : m.sent_via === "ai" ? "IA" : "Atendente";
      const texto = (m.body?.trim() || m.media_derived_text?.trim() || `[${m.type}]`).slice(0, 1500);
      return `${quem}: ${texto}`;
    })
    .join("\n");
}

/** Texto de uma linha para variável de template (a Meta recusa quebra de linha e tab). */
export function linhaDeTemplate(t: string, max = 200): string {
  const limpo = t.replace(/[\r\n\t]+/g, " ").replace(/ {4,}/g, "   ").trim();
  return (limpo.length > max ? `${limpo.slice(0, max - 1)}…` : limpo) || "-";
}

export function notaDoResumo(r: Resumo, telefone: string, idioma: "pt-BR" | "es" | "en"): string {
  const R = {
    "pt-BR": ["Resumo do atendimento", "Cliente", "Telefone", "O que queria", "Dados", "Próximo passo", "URGENTE"],
    es: ["Resumen de la atención", "Cliente", "Teléfono", "Qué quería", "Datos", "Próximo paso", "URGENTE"],
    en: ["Conversation summary", "Customer", "Phone", "Wanted", "Details", "Next step", "URGENT"],
  }[idioma];
  return [
    `${r.urgente ? `⚠️ ${R[6]} · ` : ""}${R[0]}`,
    `${R[1]}: ${r.nome}`,
    `${R[2]}: ${telefone}`,
    `${R[3]}: ${r.o_que_queria}`,
    ...(r.dados_importantes.length ? [`${R[4]}: ${r.dados_importantes.join("; ")}`] : []),
    `${R[5]}: ${r.proximo_passo}`,
  ].join("\n");
}

export async function gerarResumo(texto: string, idioma: "pt-BR" | "es" | "en"): Promise<Resumo> {
  const modelo = resolveLanguageModel("google/gemini-3.5-flash");
  if (!modelo) throw new Error("sem modelo de IA configurado na instalação");
  const lingua = idioma === "es" ? "espanhol" : idioma === "en" ? "inglês" : "português do Brasil";
  const { object } = await generateObject({
    model: modelo,
    schema: esquemaDoResumo,
    temperature: 0.2,
    system:
      `Você resume atendimentos de WhatsApp para o DONO de um pequeno negócio, em ${lingua}. ` +
      "Seja direto e concreto, como um bom recepcionista passando o recado. " +
      "Use só o que está na conversa: não invente nome, preço, data nem compromisso. " +
      "O próximo passo é uma ação do dono (ligar, mandar orçamento, confirmar horário) ou 'Nada a fazer' se a conversa se resolveu.",
    prompt: `Conversa:\n${texto}`,
  });
  return object;
}

// ---------------------------------------------------------------------------
// Envio pelo número do Atenza (Zernio)
// ---------------------------------------------------------------------------

export interface EnvioDoResumo {
  numeroDoDono: string;
  idioma: "pt-BR" | "es" | "en";
  resumo: Resumo;
  telefoneDoCliente: string;
  conversationId: string;
}

export function linhaDoAtenza(): { apiKey: string; accountId: string; base: string } | null {
  const apiKey = process.env.ZERNIO_API_KEY?.trim();
  // A linha oficial da instalação (onde o template foi aprovado). Id de conta
  // não é segredo; a variável só existe para outra instalação usar a própria.
  const accountId = process.env.ATENZA_LINHA_ZERNIO_ACCOUNT_ID?.trim() || LINHA_PADRAO;
  if (!apiKey || !accountId) return null;
  const base = (process.env.ZERNIO_API_BASE_URL?.trim() || "https://zernio.com/api").replace(/\/$/, "");
  return { apiKey, accountId, base };
}

export async function enviarResumoNoWhatsApp(
  e: EnvioDoResumo,
  deps: { fetch?: typeof fetch } = {},
): Promise<{ ok: true } | { ok: false; motivo: string }> {
  const linha = linhaDoAtenza();
  if (!linha) return { ok: false, motivo: "linha_do_atenza_nao_configurada" };
  const f = deps.fetch ?? fetch;
  const nome = e.resumo.urgente ? `URGENTE · ${e.resumo.nome}` : e.resumo.nome;
  const res = await f(`${linha.base}/v1/inbox/conversations`, {
    method: "POST",
    headers: { authorization: `Bearer ${linha.apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({
      accountId: linha.accountId,
      participantId: e.numeroDoDono.replace(/\D/g, ""),
      templateName: TEMPLATE_DO_RESUMO,
      templateLanguage: e.idioma === "es" ? "es" : "pt_BR",
      templateParams: [
        linhaDeTemplate(nome, 80),
        linhaDeTemplate(e.telefoneDoCliente, 30),
        linhaDeTemplate(e.resumo.o_que_queria),
        linhaDeTemplate(e.resumo.proximo_passo),
        e.conversationId,
      ],
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) {
    const corpo = (await res.text().catch(() => "")).slice(0, 300);
    return { ok: false, motivo: `zernio_${res.status}: ${corpo}` };
  }
  return { ok: true };
}

// ---------------------------------------------------------------------------
// A rodada
// ---------------------------------------------------------------------------

export interface ResultadoDaRodada {
  organizacoes: number;
  candidatas: number;
  resumidas: number;
  enviadas: number;
  falhas: string[];
}

export async function rodarResumos(
  admin: SupabaseClient,
  agora: Date = new Date(),
  deps: { gerar?: typeof gerarResumo; enviar?: typeof enviarResumoNoWhatsApp } = {},
): Promise<ResultadoDaRodada> {
  const gerar = deps.gerar ?? gerarResumo;
  const enviar = deps.enviar ?? enviarResumoNoWhatsApp;
  const out: ResultadoDaRodada = { organizacoes: 0, candidatas: 0, resumidas: 0, enviadas: 0, falhas: [] };

  const { data: orgs, error: orgErr } = await admin
    .from("organizations")
    .select("id, settings, locale")
    .eq("status", "active")
    .not("settings->resumo_whatsapp", "is", null);
  if (orgErr) throw new Error(`organizations: ${orgErr.message}`);

  const ativas = (orgs ?? [])
    .map((o) => ({ id: o.id as string, locale: String(o.locale ?? "pt-BR"), cfg: lerConfigDoResumo(o.settings) }))
    .filter((o): o is { id: string; locale: string; cfg: ConfigDoResumo } => o.cfg !== null);
  out.organizacoes = ativas.length;

  const ate = new Date(agora.getTime() - PARADA_MINIMA_MS).toISOString();
  const desde = new Date(agora.getTime() - PARADA_MAXIMA_MS).toISOString();
  let feitas = 0;

  for (const org of ativas) {
    if (feitas >= MAX_POR_RODADA) break;
    const idioma: "pt-BR" | "es" | "en" = org.locale.startsWith("es") ? "es" : org.locale.startsWith("en") ? "en" : "pt-BR";

    const { data: convs, error } = await admin
      .from("conversations")
      .select("id, contact_id, last_message_at")
      .eq("organization_id", org.id)
      .gte("last_message_at", desde)
      .lte("last_message_at", ate)
      .order("last_message_at", { ascending: true })
      .limit(MAX_POR_RODADA);
    if (error) {
      out.falhas.push(`${org.id}: ${error.message}`);
      continue;
    }

    for (const c of convs ?? []) {
      if (feitas >= MAX_POR_RODADA) break;
      const conversa = c as { id: string; contact_id: string; last_message_at: string };

      // Já resumida depois da última mensagem?
      const { data: nota } = await admin
        .from("conversation_notes")
        .select("id")
        .eq("conversation_id", conversa.id)
        .eq("created_by_name", AUTOR_DA_NOTA)
        .gte("created_at", conversa.last_message_at)
        .limit(1);
      if ((nota ?? []).length > 0) continue;

      const { data: msgs } = await admin
        .from("messages")
        .select("direction, body, media_derived_text, type, sent_via, created_at")
        .eq("conversation_id", conversa.id)
        .order("created_at", { ascending: false })
        .limit(60);
      const mensagens = ((msgs ?? []) as Mensagem[]).reverse();
      // Só o que a IA atendeu e onde o cliente falou alguma coisa.
      if (!mensagens.some((m) => m.sent_via === "ai") || !mensagens.some((m) => m.direction === "inbound")) continue;

      out.candidatas++;
      feitas++;
      try {
        const { data: contato } = await admin
          .from("contacts")
          .select("phone, name")
          .eq("id", conversa.contact_id)
          .maybeSingle();
        const telefone = String((contato as { phone?: string } | null)?.phone ?? "-");
        const resumo = await gerar(transcricao(mensagens), idioma);
        const nomeSalvo = (contato as { name?: string } | null)?.name?.trim();
        if (nomeSalvo && /^(não informou|no informó|not provided)$/i.test(resumo.nome.trim())) resumo.nome = nomeSalvo;

        const { error: notaErr } = await admin.from("conversation_notes").insert({
          organization_id: org.id,
          conversation_id: conversa.id,
          body: notaDoResumo(resumo, telefone, idioma),
          created_by_name: AUTOR_DA_NOTA,
          created_by_user_id: null,
        });
        if (notaErr) throw new Error(`nota: ${notaErr.message}`);
        out.resumidas++;

        const r = await enviar({
          numeroDoDono: org.cfg.numero,
          idioma,
          resumo,
          telefoneDoCliente: telefone,
          conversationId: conversa.id,
        });
        if (r.ok) out.enviadas++;
        else out.falhas.push(`${conversa.id}: ${r.motivo}`);
      } catch (err) {
        const motivo = err instanceof Error ? err.message : String(err);
        out.falhas.push(`${conversa.id}: ${motivo}`);
        logger.warn("[resumo-do-atendimento] falhou", { conversationId: conversa.id, motivo });
      }
    }
  }
  return out;
}

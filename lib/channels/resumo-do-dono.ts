/**
 * Entrega do RESUMO DE ATENDIMENTO ao WhatsApp pessoal do dono, pela linha
 * oficial da instalação (Zernio), com o template de utilidade aprovado — o
 * único jeito de chegar fora da janela de 24 h. O que vai no resumo é decidido
 * em `lib/resumo/resumo-do-atendimento.ts`; aqui mora só o transporte.
 */

/** Template aprovado na conta WhatsApp da linha oficial (pt_BR e es). */
export const TEMPLATE_DO_RESUMO = "resumo_atendimento_ia";
/** O mesmo resumo para uma LIGAÇÃO atendida pela IA; o botão abre o contato. */
export const TEMPLATE_DA_LIGACAO = "resumo_ligacao_ia";
/** Conta Zernio da linha oficial (+1 315 597-0553), dona do template acima. */
const LINHA_PADRAO = "6b1c5754c99704d2808c15c1";

export interface ResumoParaEnvio {
  nome: string;
  o_que_queria: string;
  proximo_passo: string;
  urgente: boolean;
}

/** Texto de uma linha para variável de template (a Meta recusa quebra de linha e tab). */
export function linhaDeTemplate(t: string, max = 200): string {
  const limpo = t.replace(/[\r\n\t]+/g, " ").replace(/ {4,}/g, "   ").trim();
  return (limpo.length > max ? `${limpo.slice(0, max - 1)}…` : limpo) || "-";
}

// ---------------------------------------------------------------------------
export interface EnvioDoResumo {
  numeroDoDono: string;
  idioma: "pt-BR" | "es" | "en";
  resumo: ResumoParaEnvio;
  telefoneDoCliente: string;
  /** Conversa (WhatsApp) ou contato (ligação) que o botão do template abre. */
  conversationId: string;
  tipo?: "conversa" | "ligacao";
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
      templateName: e.tipo === "ligacao" ? TEMPLATE_DA_LIGACAO : TEMPLATE_DO_RESUMO,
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

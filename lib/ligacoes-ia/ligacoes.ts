/**
 * LIGAÇÕES ATENDIDAS PELA IA — opcional, por organização.
 *
 * O cliente quer que a IA atenda o telefone da empresa. Para isso ele precisa
 * de um número brasileiro em nome DELE (a Anatel exige documento de quem usa a
 * linha), e depois desvia o telefone da empresa para esse número. O cadastro
 * com os documentos é feito aqui dentro do Atenza e repassado ao motor de voz;
 * nenhum documento fica guardado no Atenza.
 *
 * Estado em `organizations.settings.ligacoes_ia` (escrito só pelo servidor,
 * com o cliente admin — o tenant não escreve `organizations`).
 *
 * Custo: do cliente, cobrado na assinatura dele — o número por mês e os
 * minutos falados. O preço aparece ANTES de qualquer documento.
 */
import { createAdminClient } from "@/lib/supabase/admin";

export type StatusDaLinha = "em_analise" | "ativa" | "recusada" | "cancelada";

export interface EstadoDaLinha {
  status: StatusDaLinha;
  tipo: "empresa" | "pessoa";
  ddd: string;
  numero: string;
  pedidoId: string;
  grupoId: string | null;
  motivo: string | null;
  enviadoEm: string;
  ativadaEm: string | null;
  precoAceitoEm: string;
  /** Itens que a linha acrescentou à assinatura do Stripe (para tirar ao cancelar). */
  itensDaAssinatura: string[];
}

export function lerEstadoDaLinha(settings: unknown): EstadoDaLinha | null {
  const l = ((settings ?? {}) as { ligacoes_ia?: unknown }).ligacoes_ia as Partial<EstadoDaLinha> | undefined;
  if (!l || typeof l !== "object" || !l.status || !l.numero || !l.pedidoId) return null;
  return {
    status: l.status,
    tipo: l.tipo === "pessoa" ? "pessoa" : "empresa",
    ddd: String(l.ddd ?? ""),
    numero: String(l.numero),
    pedidoId: String(l.pedidoId),
    grupoId: l.grupoId ?? null,
    motivo: l.motivo ?? null,
    enviadoEm: String(l.enviadoEm ?? ""),
    ativadaEm: l.ativadaEm ?? null,
    precoAceitoEm: String(l.precoAceitoEm ?? ""),
    itensDaAssinatura: Array.isArray(l.itensDaAssinatura) ? l.itensDaAssinatura.map(String) : [],
  };
}

export async function gravarEstadoDaLinha(organizationId: string, estado: EstadoDaLinha | null): Promise<void> {
  const admin = createAdminClient();
  const { data, error } = await admin.from("organizations").select("settings").eq("id", organizationId).maybeSingle();
  if (error) throw new Error(error.message);
  const atuais = ((data?.settings as Record<string, unknown> | null) ?? {}) as Record<string, unknown>;
  const { error: updErr } = await admin
    .from("organizations")
    .update({ settings: { ...atuais, ligacoes_ia: estado } })
    .eq("id", organizationId);
  if (updErr) throw new Error(updErr.message);
}

/** DDDs em que há número disponível (medido em 11/12/2026). A tela confirma ao vivo. */
export const DDDS = [
  { ddd: "11", cidade: "São Paulo" },
  { ddd: "21", cidade: "Rio de Janeiro" },
  { ddd: "31", cidade: "Belo Horizonte" },
  { ddd: "41", cidade: "Curitiba" },
  { ddd: "51", cidade: "Porto Alegre" },
  { ddd: "62", cidade: "Goiânia" },
  { ddd: "81", cidade: "Recife" },
  { ddd: "85", cidade: "Fortaleza" },
] as const;

/** Preço que o cliente vê antes de mandar documento. Os mesmos valores dos preços no Stripe. */
export const PRECO = {
  BRL: { numeroMes: 29.9, minuto: 0.6, simbolo: "R$" },
  USD: { numeroMes: 6, minuto: 0.12, simbolo: "US$" },
} as const;

/** `lookup_key` dos preços no Stripe — sem variável de ambiente para cada um. */
export const CHAVES_DE_PRECO = {
  BRL: { numero: "atenza_linha_ia_numero_brl", minutos: "atenza_linha_ia_minutos_brl" },
  USD: { numero: "atenza_linha_ia_numero_usd", minutos: "atenza_linha_ia_minutos_usd" },
} as const;

/** Evento do medidor "Minutos Atenza" no Stripe. */
export const EVENTO_DE_MINUTOS = "atenza_minutos";

export function formatarPreco(valor: number, moeda: "BRL" | "USD"): string {
  return moeda === "BRL"
    ? `R$ ${valor.toFixed(2).replace(".", ",")}`
    : `US$ ${valor.toFixed(2)}`;
}

/** "+551141182109" → "(11) 4118-2109". */
export function numeroLegivel(e164: string): string {
  const d = e164.replace(/\D/g, "").replace(/^55/, "");
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  return e164;
}

/**
 * Códigos de desvio do celular (padrão GSM — valem para Vivo, Claro, TIM e Oi).
 * O número vai com DDD, sem o zero. Telefone FIXO não usa estes códigos: o
 * desvio do fixo é pedido à operadora.
 */
export function codigosDeDesvio(e164: string): Array<{ quando: string; ligar: string; desligar: string }> {
  const n = e164.replace(/\D/g, "").replace(/^55/, "");
  return [
    { quando: "Quando você não atender", ligar: `**61*${n}#`, desligar: "##61#" },
    { quando: "Quando a linha estiver ocupada", ligar: `**67*${n}#`, desligar: "##67#" },
    { quando: "Quando o celular estiver desligado ou sem sinal", ligar: `**62*${n}#`, desligar: "##62#" },
    { quando: "Sempre (todas as ligações vão para a IA)", ligar: `**21*${n}#`, desligar: "##21#" },
  ];
}

// ---------------------------------------------------------------------------
// A ligação que terminou
// ---------------------------------------------------------------------------

export interface LigacaoTerminada {
  orgId: string;
  callId: string;
  from: string;
  to: string;
  durationSeconds: number;
  outcome: string | null;
  transcript: Array<{ role: string; text: string }>;
  endedAt: string;
}

/** A ligação como texto corrido para o resumo. */
export function transcricaoDaLigacao(turnos: LigacaoTerminada["transcript"]): string {
  return turnos
    .filter((t) => t.text?.trim())
    .map((t) => `${t.role === "user" ? "Cliente" : "IA"}: ${t.text.trim().slice(0, 1500)}`)
    .join("\n");
}

export function minutosCobrados(segundos: number): number {
  return Math.max(1, Math.ceil(segundos / 60));
}

/** Telefone de quem ligou em E.164, ou null (número oculto). */
export function telefoneDeQuemLigou(bruto: string): string | null {
  const d = (bruto ?? "").replace(/\D/g, "");
  if (d.length < 8 || d.length > 15) return null;
  return `+${d}`;
}

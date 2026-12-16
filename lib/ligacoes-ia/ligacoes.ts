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
import {
  LIMITE_PENDENTE_CENTAVOS,
  RECADO_ATENDIMENTO_CURTO,
  ehPlanoDeLigacao,
  situacaoDoEspecial,
  type AtendimentoEspecial,
  type PlanoDeLigacaoId,
  type ModoDoTelefone,
  type SegundosDeToque,
  type UsoDaLinha,
} from "@/lib/ligacoes-ia/modos";

export * from "@/lib/ligacoes-ia/modos";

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
  /** Desvio do número que ele já tem (padrão) ou só o número novo. */
  uso?: UsoDaLinha;
  /** O que está valendo hoje. No desvio é o que ele marcou ao discar o código; null = ainda não escolheu. */
  modo?: ModoDoTelefone | null;
  segundos?: SegundosDeToque;
  /** Celular que toca primeiro (só no uso "so_numero"), em E.164. */
  celular?: string | null;
  especial?: AtendimentoEspecial | null;
  /** Plano de ligações (minutos por mês). Sem plano = linha antiga, cobrada por minuto no medidor. */
  plano?: PlanoDeLigacaoId | null;
  /** Item do plano na assinatura do Stripe (para trocar no upgrade). */
  itemDoPlano?: string | null;
  /** Consumo do ciclo — ver `usoDoCicloAtual`. Guardado cru; quem lê normaliza. */
  consumo?: unknown;
  /** Saldo pré-pago (Pix) para minutos além do plano, em centavos. */
  saldoCentavos?: number;
  /** Minutos além do plano sem saldo para pagar, em centavos — quitado na próxima recarga. */
  dividaCentavos?: number;
  /** Sessões de recarga já creditadas — a mesma recarga nunca entra duas vezes. */
  recargas?: string[];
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
    uso: l.uso === "so_numero" ? "so_numero" : "desvio",
    modo: l.modo === "toca_primeiro" || l.modo === "ia_atende_tudo" || l.modo === "desligado" ? l.modo : null,
    segundos: l.segundos === 15 ? 15 : 20,
    celular: typeof l.celular === "string" ? l.celular : null,
    especial:
      l.especial && typeof l.especial === "object" && l.especial.recado && l.especial.inicio && l.especial.fim
        ? { recado: String(l.especial.recado), inicio: String(l.especial.inicio), fim: String(l.especial.fim) }
        : null,
    plano: ehPlanoDeLigacao(l.plano) ? l.plano : null,
    itemDoPlano: typeof l.itemDoPlano === "string" ? l.itemDoPlano : null,
    consumo: l.consumo ?? null,
    saldoCentavos: typeof l.saldoCentavos === "number" && Number.isFinite(l.saldoCentavos) ? Math.max(0, Math.round(l.saldoCentavos)) : 0,
    dividaCentavos: typeof l.dividaCentavos === "number" && Number.isFinite(l.dividaCentavos) ? Math.max(0, Math.round(l.dividaCentavos)) : 0,
    recargas: Array.isArray(l.recargas) ? l.recargas.map(String).slice(0, 50) : [],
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

/**
 * O que o motor de voz precisa saber. Só o uso "so_numero" toca o celular pelo
 * motor: no desvio quem faz tocar é a operadora do cliente — se o motor também
 * discasse o celular desviado, a ligação voltaria para cá em círculo.
 */
export function configParaOMotor(estado: EstadoDaLinha): {
  roteamento: { modo: "ia" | "toca_primeiro"; celular: string | null; segundos: number };
  especial: AtendimentoEspecial | null;
} {
  const toca = estado.uso === "so_numero" && estado.modo === "toca_primeiro" && Boolean(estado.celular);
  const doDono = estado.especial && situacaoDoEspecial(estado.especial) !== "encerrado" ? estado.especial : null;
  // Pendência acima do limite: a IA atende curto (o recado do dono, se houver, tem prioridade).
  const curto =
    !doDono && (estado.dividaCentavos ?? 0) >= LIMITE_PENDENTE_CENTAVOS
      ? { recado: RECADO_ATENDIMENTO_CURTO, inicio: new Date(Date.now() - 60_000).toISOString(), fim: new Date(Date.now() + 60 * 86_400_000).toISOString() }
      : null;
  return {
    roteamento: { modo: toca ? "toca_primeiro" : "ia", celular: toca ? estado.celular ?? null : null, segundos: estado.segundos ?? 20 },
    especial: doDono ?? curto,
  };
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
  /** Id da gravação no motor de voz (o áudio que o dono ouve na ficha), quando houve. */
  gravacao?: string;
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

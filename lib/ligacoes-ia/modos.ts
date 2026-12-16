/**
 * QUEM ATENDE e ATENDIMENTO ESPECIAL — regras puras, sem banco, para a tela
 * (componente de cliente) e o servidor usarem as mesmas.
 */

/** Como o cliente usa a linha: desviando o número que já tem, ou só com o número novo. */
export type UsoDaLinha = "desvio" | "so_numero";

/** Quem atende: o celular toca primeiro, a IA atende tudo, ou a IA fica de fora (desvio desligado). */
export type ModoDoTelefone = "toca_primeiro" | "ia_atende_tudo" | "desligado";

/** Atendimento por um período (luto, férias…). Enquanto vale, substitui o atendimento normal. */
export interface AtendimentoEspecial {
  recado: string;
  inicio: string;
  fim: string;
}

export const SEGUNDOS_DE_TOQUE = [15, 20] as const;
export type SegundosDeToque = (typeof SEGUNDOS_DE_TOQUE)[number];

/** Os três modos do desvio, com o motivo de usar cada um (a tela traduz com t()). */
export const MODOS_DO_DESVIO: ReadonlyArray<{ id: ModoDoTelefone; titulo: string; porque: string }> = [
  {
    id: "toca_primeiro",
    titulo: "Toca no meu celular primeiro",
    porque:
      "Recomendado para o dia a dia. Seu celular toca; se você não atender, a IA atende, anota tudo e manda o resumo. Para você fica como uma chamada perdida — é só ler o resumo e, se quiser, ligar de volta.",
  },
  {
    id: "ia_atende_tudo",
    titulo: "A IA atende todas as ligações",
    porque:
      "Para um dia em que você não quer atender ninguém. Seu celular não toca. Quando quiser voltar ao normal, ative “Toca no meu celular primeiro”.",
  },
  {
    id: "desligado",
    titulo: "Desligado — só eu atendo",
    porque: "Tira todos os desvios. A IA não atende nenhuma ligação, nem as que você perder.",
  },
];

/** O número no formato do código de desvio: DDD + número, sem +55. */
function numeroParaCodigo(e164: string): string {
  return e164.replace(/\D/g, "").replace(/^55/, "");
}

/**
 * Os códigos para chegar ao modo escolhido, saindo do modo atual.
 * Um modo exclui o outro: o 21 (tudo para a IA) passa por cima do 61, então
 * voltar ao "toca primeiro" pede tirar o 21 antes.
 */
export function passosParaOModo(
  e164: string,
  alvo: ModoDoTelefone,
  atual: ModoDoTelefone | null,
  segundos: SegundosDeToque,
): string[] {
  const n = numeroParaCodigo(e164);
  if (alvo === "ia_atende_tudo") return [`**21*${n}#`];
  if (alvo === "desligado") return ["##002#"];
  const toque = `**61*${n}**${segundos}#`;
  return atual === "ia_atende_tudo" ? ["##21#", toque] : [toque];
}

/** Link que abre o discador já com o código (o # vira %23). O iPhone não aceita: lá o cliente copia. */
export function linkDoDiscador(codigo: string): string {
  return `tel:${codigo.replace(/#/g, "%23")}`;
}

/** Celular digitado pelo cliente → E.164 (Brasil por padrão). Null se não parece celular. */
export function celularE164(bruto: string): string | null {
  let d = (bruto ?? "").replace(/\D/g, "");
  if (d.startsWith("0")) d = d.replace(/^0+/, "");
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  if (!/^55\d{10,11}$/.test(d)) return /^\d{11,15}$/.test(d) && (bruto ?? "").trim().startsWith("+") ? `+${d}` : null;
  return `+${d}`;
}

export type SituacaoDoEspecial = "agendado" | "ativo" | "encerrado";

export function situacaoDoEspecial(e: AtendimentoEspecial | null | undefined, agora: Date = new Date()): SituacaoDoEspecial | null {
  if (!e) return null;
  const t = agora.getTime();
  const ini = Date.parse(e.inicio);
  const fim = Date.parse(e.fim);
  if (!Number.isFinite(ini) || !Number.isFinite(fim)) return null;
  if (t >= fim) return "encerrado";
  return t >= ini ? "ativo" : "agendado";
}

/** Primeiro problema do atendimento especial, em português simples; null quando está bom. */
export function validarEspecial(e: Partial<AtendimentoEspecial> | null | undefined, agora: Date = new Date()): string | null {
  if (!e?.recado?.trim()) return "Escreva como a IA deve atender nesse período.";
  if (e.recado.trim().length > 2000) return "As instruções podem ter no máximo 2.000 letras.";
  const ini = Date.parse(e.inicio ?? "");
  const fim = Date.parse(e.fim ?? "");
  if (!Number.isFinite(ini) || !Number.isFinite(fim)) return "Escolha a data de início e a de término.";
  if (fim <= ini) return "O término precisa ser depois do início.";
  if (fim <= agora.getTime()) return "O término já passou. Escolha uma data futura.";
  if (fim - ini > 90 * 24 * 3600 * 1000) return "O atendimento especial pode durar no máximo 90 dias.";
  return null;
}


// ---------------------------------------------------------------------------
// PLANOS DE LIGAÇÃO — minutos por mês, mostrados como ligações de 5 minutos
// ---------------------------------------------------------------------------
//
// Ninguém é cortado: a ligação dura o quanto precisar e gasta os minutos que
// durou. Uma ligação de 40 minutos vale 8 "ligações de 5". O plano promete
// MINUTOS; as ligações são a régua para o dono entender quanto cabe.
// Conta a ligação que a IA atende e a que o dono atende no celular (no uso
// "só número novo" — as duas passam pela nossa linha e as duas custam).

export type PlanoDeLigacaoId = "starter" | "pro" | "crew";

export const MINUTOS_POR_LIGACAO = 5;
/** Minuto além do plano, descontado do saldo (Pix). */
export const MINUTO_EXTRA_CENTAVOS = 60;

export interface PlanoDeLigacao {
  id: PlanoDeLigacaoId;
  nome: string;
  minutos: number;
  ligacoes: number;
  precoMesCentavos: number;
  /** `lookup_key` do preço mensal no Stripe (BRL). */
  chaveDePreco: string;
}

export const PLANOS_DE_LIGACAO: Readonly<Record<PlanoDeLigacaoId, PlanoDeLigacao>> = {
  starter: { id: "starter", nome: "Starter", minutos: 500, ligacoes: 100, precoMesCentavos: 24700, chaveDePreco: "atenza_ligacoes_starter_brl" },
  pro: { id: "pro", nome: "Pro", minutos: 2000, ligacoes: 400, precoMesCentavos: 74700, chaveDePreco: "atenza_ligacoes_pro_brl" },
  crew: { id: "crew", nome: "Crew", minutos: 5000, ligacoes: 1000, precoMesCentavos: 149700, chaveDePreco: "atenza_ligacoes_crew_brl" },
};

export const ORDEM_DOS_PLANOS_DE_LIGACAO: PlanoDeLigacaoId[] = ["starter", "pro", "crew"];

export function ehPlanoDeLigacao(v: unknown): v is PlanoDeLigacaoId {
  return v === "starter" || v === "pro" || v === "crew";
}

export function proximoPlanoDeLigacao(id: PlanoDeLigacaoId): PlanoDeLigacao | null {
  const i = ORDEM_DOS_PLANOS_DE_LIGACAO.indexOf(id);
  const prox = ORDEM_DOS_PLANOS_DE_LIGACAO[i + 1];
  return prox ? PLANOS_DE_LIGACAO[prox] : null;
}

/** Pendência (R$ 30 = 50 minutos) a partir da qual a IA atende curto. */
export const LIMITE_PENDENTE_CENTAVOS = 3000;

/**
 * Recado do "atendimento curto": a IA segue sendo a recepcionista da empresa,
 * mas só anota quem ligou e o que precisa, para o dono retornar.
 */
export const RECADO_ATENDIMENTO_CURTO =
  "Atenda de forma breve e gentil: diga que a equipe vai retornar o quanto antes, anote o nome, o telefone e em uma frase o que a pessoa precisa, e encerre. Não faça orçamento nem explique serviços em detalhe.";

/** Recargas sugeridas de saldo por Pix, em reais. */
export const RECARGAS_PIX = [50, 100, 200] as const;
export const RECARGA_MINIMA = 20;
export const RECARGA_MAXIMA = 2000;

/** O consumo do ciclo atual. Zera sozinho quando o ciclo da assinatura vira. */
export interface UsoDoCiclo {
  /** Fim do ciclo (current_period_end da assinatura, ou fim do mês). */
  ate: string;
  minutosIa: number;
  minutosDono: number;
  /** Minutos além do plano pagos com o saldo. */
  minutosExtra: number;
  /** Minutos além do plano quando o saldo já tinha acabado. */
  minutosSemSaldo: number;
  ligacoes: number;
  maiorLigacaoMin: number;
  /** Avisos já mandados neste ciclo (80, 100, 0 = saldo acabou). */
  avisos: number[];
  /** Últimas ligações contadas — a mesma ligação nunca conta duas vezes. */
  contadas: string[];
}

export function cicloVazio(ate: string): UsoDoCiclo {
  return { ate, minutosIa: 0, minutosDono: 0, minutosExtra: 0, minutosSemSaldo: 0, ligacoes: 0, maiorLigacaoMin: 0, avisos: [], contadas: [] };
}

/** Lê o uso guardado; se o ciclo já virou (ou não existe), começa um novo. */
export function usoDoCicloAtual(guardado: unknown, ateDoCiclo: string): UsoDoCiclo {
  const u = guardado as Partial<UsoDoCiclo> | null | undefined;
  if (!u || typeof u !== "object" || u.ate !== ateDoCiclo) return cicloVazio(ateDoCiclo);
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
  return {
    ate: ateDoCiclo,
    minutosIa: n(u.minutosIa),
    minutosDono: n(u.minutosDono),
    minutosExtra: n(u.minutosExtra),
    minutosSemSaldo: n(u.minutosSemSaldo),
    ligacoes: n(u.ligacoes),
    maiorLigacaoMin: n(u.maiorLigacaoMin),
    avisos: Array.isArray(u.avisos) ? u.avisos.filter((x): x is number => typeof x === "number") : [],
    contadas: Array.isArray(u.contadas) ? u.contadas.map(String).slice(0, 200) : [],
  };
}

/** Fim do mês corrente (UTC) — ciclo de quem não tem assinatura no Stripe. */
export function fimDoMes(agora: Date = new Date()): string {
  return new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() + 1, 1)).toISOString();
}

export type FaixaDoUso = "tranquilo" | "quase" | "acabou" | "sem_saldo";

export interface ResumoDoUso {
  plano: PlanoDeLigacao;
  usados: number;
  restantes: number;
  porcento: number;
  /** Ligações de 5 minutos já consumidas (arredonda para cima). */
  ligacoesUsadas: number;
  ligacoesRestantes: number;
  saldoCentavos: number;
  /** Quantas ligações de 5 minutos o saldo ainda paga. */
  ligacoesNoSaldo: number;
  faixa: FaixaDoUso;
}

export function resumoDoUso(planoId: PlanoDeLigacaoId, uso: UsoDoCiclo, saldoCentavos: number): ResumoDoUso {
  const plano = PLANOS_DE_LIGACAO[planoId];
  const usados = Math.min(plano.minutos, uso.minutosIa + uso.minutosDono - uso.minutosExtra - uso.minutosSemSaldo);
  const restantes = Math.max(0, plano.minutos - usados);
  const porcento = Math.min(100, Math.floor((usados / plano.minutos) * 100));
  const ligacoesUsadas = Math.min(plano.ligacoes, Math.ceil(usados / MINUTOS_POR_LIGACAO));
  const ligacoesNoSaldo = Math.floor(Math.max(0, saldoCentavos) / (MINUTO_EXTRA_CENTAVOS * MINUTOS_POR_LIGACAO));
  const faixa: FaixaDoUso =
    restantes > 0 ? (porcento >= 80 ? "quase" : "tranquilo") : saldoCentavos >= MINUTO_EXTRA_CENTAVOS ? "acabou" : "sem_saldo";
  return {
    plano,
    usados,
    restantes,
    porcento,
    ligacoesUsadas,
    ligacoesRestantes: Math.max(0, plano.ligacoes - ligacoesUsadas),
    saldoCentavos: Math.max(0, saldoCentavos),
    ligacoesNoSaldo,
    faixa,
  };
}

export interface ResultadoDoConsumo {
  uso: UsoDoCiclo;
  saldoCentavos: number;
  /** Minutos que couberam no plano. */
  noPlano: number;
  /** Minutos pagos com o saldo. */
  doSaldo: number;
  /** Minutos que passaram do plano sem saldo para pagar. */
  semSaldo: number;
  /** Avisos que esta ligação disparou (80, 100, 0). */
  avisosNovos: number[];
  repetida: boolean;
}

/**
 * Conta uma ligação: primeiro gasta o plano, depois o saldo, e o que sobrar
 * fica como "sem saldo" (a ligação já aconteceu — não se corta ninguém).
 */
export function consumirMinutos(
  planoId: PlanoDeLigacaoId,
  uso: UsoDoCiclo,
  saldoCentavos: number,
  ligacao: { id: string; minutos: number; quem: "ia" | "dono" },
): ResultadoDoConsumo {
  if (uso.contadas.includes(ligacao.id)) {
    return { uso, saldoCentavos, noPlano: 0, doSaldo: 0, semSaldo: 0, avisosNovos: [], repetida: true };
  }
  const plano = PLANOS_DE_LIGACAO[planoId];
  const minutos = Math.max(1, Math.ceil(ligacao.minutos));
  const antes = resumoDoUso(planoId, uso, saldoCentavos);
  const noPlano = Math.min(minutos, antes.restantes);
  let resto = minutos - noPlano;
  const doSaldo = Math.min(resto, Math.floor(Math.max(0, saldoCentavos) / MINUTO_EXTRA_CENTAVOS));
  resto -= doSaldo;
  const novo: UsoDoCiclo = {
    ...uso,
    minutosIa: uso.minutosIa + (ligacao.quem === "ia" ? minutos : 0),
    minutosDono: uso.minutosDono + (ligacao.quem === "dono" ? minutos : 0),
    minutosExtra: uso.minutosExtra + doSaldo,
    minutosSemSaldo: uso.minutosSemSaldo + resto,
    ligacoes: uso.ligacoes + 1,
    maiorLigacaoMin: Math.max(uso.maiorLigacaoMin, minutos),
    contadas: [ligacao.id, ...uso.contadas].slice(0, 200),
    avisos: [...uso.avisos],
  };
  const saldo = Math.max(0, saldoCentavos) - doSaldo * MINUTO_EXTRA_CENTAVOS;
  const depois = resumoDoUso(planoId, novo, saldo);
  const avisosNovos: number[] = [];
  const marcar = (a: number) => {
    if (!novo.avisos.includes(a)) {
      novo.avisos.push(a);
      avisosNovos.push(a);
    }
  };
  if (depois.porcento >= 80 && plano.minutos > 0) marcar(80);
  if (depois.restantes === 0) marcar(100);
  if (depois.restantes === 0 && saldo < MINUTO_EXTRA_CENTAVOS && (doSaldo > 0 || resto > 0)) marcar(0);
  return { uso: novo, saldoCentavos: saldo, noPlano, doSaldo, semSaldo: resto, avisosNovos, repetida: false };
}

/** "R$ 247,00" */
export function reais(centavos: number): string {
  return `R$ ${(centavos / 100).toFixed(2).replace(".", ",")}`;
}

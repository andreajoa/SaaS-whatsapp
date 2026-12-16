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


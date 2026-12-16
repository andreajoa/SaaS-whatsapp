/**
 * O histórico das ligações que a IA atendeu, como o painel mostra.
 *
 * `registrar.ts` guarda cada ligação na ficha do contato
 * (`contacts.source_metadata.ligacoes_ia`, as 20 mais recentes, transcrição
 * inclusa). Até 16/12/2026 nenhuma tela lia esse campo: o resumo só aparecia
 * como nota quando a pessoa já tinha conversa no WhatsApp — quem ligava pela
 * primeira vez ficava invisível no painel. Aqui mora a leitura; as telas só
 * desenham.
 *
 * O campo é JSON livre (veio do banco, pode ter sido editado à mão ou gravado
 * por uma versão antiga): nada é confiado — o que não tem a forma esperada é
 * descartado, nunca derruba a tela.
 */

export interface LigacaoDaIA {
  /** ISO do fim da ligação. */
  em: string;
  duracaoS: number;
  nome: string | null;
  oQueQueria: string | null;
  proximoPasso: string | null;
  dados: string[];
  urgente: boolean;
  /** Linhas "Cliente: …" / "IA: …", na ordem da conversa. */
  transcricao: string;
  /** Id da gravação no motor de voz; sem ele a ligação não tem áudio para ouvir. */
  gravacao: string | null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Endereço do áudio de uma ligação, servido pelo Atenza (o navegador nunca fala com o motor). */
export function enderecoDaGravacao(contactId: string, gravacao: string): string {
  return `/api/v1/ligacoes-ia/gravacao?contato=${encodeURIComponent(contactId)}&g=${encodeURIComponent(gravacao)}`;
}

export interface LinhaDaTranscricao {
  quem: "cliente" | "ia";
  texto: string;
}

const texto = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);

function dadosDe(v: unknown): string[] {
  if (Array.isArray(v)) return v.map(texto).filter((s): s is string => s !== null);
  const s = texto(v);
  return s ? [s] : [];
}

function umaLigacao(v: unknown): LigacaoDaIA | null {
  if (!v || typeof v !== "object") return null;
  const r = v as Record<string, unknown>;
  const em = texto(r.em);
  if (!em || Number.isNaN(Date.parse(em))) return null;
  const duracao = typeof r.duracao_s === "number" && Number.isFinite(r.duracao_s) ? Math.max(0, Math.round(r.duracao_s)) : 0;
  return {
    em,
    duracaoS: duracao,
    nome: texto(r.nome),
    oQueQueria: texto(r.o_que_queria),
    proximoPasso: texto(r.proximo_passo),
    dados: dadosDe(r.dados),
    urgente: r.urgente === true,
    transcricao: typeof r.transcricao === "string" ? r.transcricao : "",
    gravacao: typeof r.gravacao === "string" && UUID.test(r.gravacao) ? r.gravacao : null,
  };
}

/** As ligações guardadas na ficha de um contato, da mais nova para a mais velha. */
export function ligacoesDoContato(sourceMetadata: unknown): LigacaoDaIA[] {
  if (!sourceMetadata || typeof sourceMetadata !== "object") return [];
  const lista = (sourceMetadata as Record<string, unknown>).ligacoes_ia;
  if (!Array.isArray(lista)) return [];
  return lista
    .map(umaLigacao)
    .filter((l): l is LigacaoDaIA => l !== null)
    .sort((a, b) => Date.parse(b.em) - Date.parse(a.em));
}

/** A transcrição em falas, para desenhar como conversa. Linha sem dono vira continuação da anterior. */
export function linhasDaTranscricao(transcricao: string): LinhaDaTranscricao[] {
  const out: LinhaDaTranscricao[] = [];
  for (const bruta of transcricao.split("\n")) {
    const linha = bruta.trim();
    if (!linha) continue;
    const m = /^(Cliente|IA)\s*:\s*(.*)$/.exec(linha);
    if (m) {
      out.push({ quem: m[1] === "IA" ? "ia" : "cliente", texto: m[2] ?? "" });
    } else if (out.length > 0) {
      out[out.length - 1]!.texto += ` ${linha}`;
    } else {
      out.push({ quem: "cliente", texto: linha });
    }
  }
  return out.filter((l) => l.texto.trim());
}

export interface UltimaLigacao {
  contatoId: string;
  contato: string;
  telefone: string | null;
  em: string;
  duracaoS: number;
  oQueQueria: string | null;
  proximoPasso: string | null;
  urgente: boolean;
}

interface ContatoComLigacoes {
  id: string;
  name?: string | null;
  display_name?: string | null;
  phone_number?: string | null;
  ligacoes?: unknown;
}

/** As últimas ligações da empresa inteira, juntando as fichas, da mais nova para a mais velha. */
export function ultimasLigacoes(contatos: ContatoComLigacoes[], limite = 20): UltimaLigacao[] {
  const todas: UltimaLigacao[] = [];
  for (const c of contatos) {
    for (const l of ligacoesDoContato({ ligacoes_ia: c.ligacoes })) {
      todas.push({
        contatoId: c.id,
        contato: texto(c.name) ?? texto(c.display_name) ?? l.nome ?? texto(c.phone_number) ?? "",
        telefone: texto(c.phone_number),
        em: l.em,
        duracaoS: l.duracaoS,
        oQueQueria: l.oQueQueria,
        proximoPasso: l.proximoPasso,
        urgente: l.urgente,
      });
    }
  }
  return todas.sort((a, b) => Date.parse(b.em) - Date.parse(a.em)).slice(0, limite);
}

/** "3 min 05 s" / "45 s". */
export function duracaoLegivel(segundos: number): string {
  const s = Math.max(0, Math.round(segundos));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m > 0 ? `${m} min ${String(r).padStart(2, "0")} s` : `${r} s`;
}

/**
 * O HORÁRIO DE ATENDIMENTO QUE ESTÁ ESCRITO NO SITE DO CLIENTE.
 *
 * O dono cola o endereço do site e a IA aprende o negócio (`lib/ai/rag/ingest/site.ts`).
 * O horário de funcionamento quase sempre está lá — no rodapé, na página de
 * contato — mas ia só para o conhecimento da IA: ela INFORMAVA o horário e não
 * conseguia MARCAR, porque a agenda só oferece vaga dentro da jornada publicada
 * em `attendant_availability.schedule`.
 *
 * Este módulo acha o horário nas páginas lidas e devolve no formato da jornada
 * (`{dow, start, end}`). Ele NÃO grava nada: o painel mostra o que achou e o
 * dono confirma com um clique (`/api/v1/agenda/horario-do-site`). Ler horário de
 * texto livre erra às vezes; publicar sozinho um horário errado faria a IA
 * marcar cliente com a porta fechada.
 *
 * Ordem de confiança:
 *   1. dados estruturados (`openingHoursSpecification` / `openingHours` do
 *      schema.org, em JSON-LD ou microdata) — escritos para máquina ler;
 *   2. texto perto de um rótulo ("Horário de funcionamento", "Atendimento",
 *      "Horario de atención", "Opening hours");
 *   3. texto sem rótulo, só se cobrir dois dias ou mais.
 *
 * Função pura, sem rede e sem banco.
 */
import type { ScheduleWindow } from "@/lib/schemas/routing";

export interface HorarioDoSite {
  windows: ScheduleWindow[];
  /** O trecho do site de onde saiu, para o dono conferir. */
  trecho: string;
  pagina?: string;
  origem: "dados_estruturados" | "texto";
}

const MAX_JANELAS = 50;

/** Sem acento e em minúsculas: "Sábado" e "sabado" são a mesma palavra aqui. */
function semAcento(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function hhmm(h: number, m: number): string | null {
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || m < 0 || m > 59) return null;
  if (h === 24 && m === 0) return "23:59";
  if (h > 23) return null;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/**
 * Ordena (segunda primeiro, domingo no fim), tira as inválidas e JUNTA as que
 * se encostam no mesmo dia: "8h–18h" e "9h–17h" da mesma segunda viram 8h–18h,
 * senão a agenda oferecia o mesmo horário duas vezes.
 */
function arrumar(windows: ScheduleWindow[]): ScheduleWindow[] {
  const porDia = new Map<number, ScheduleWindow[]>();
  for (const w of windows) {
    if (!(w.start < w.end)) continue;
    porDia.set(w.dow, [...(porDia.get(w.dow) ?? []), w]);
  }
  const out: ScheduleWindow[] = [];
  const ordem = (d: number) => (d === 0 ? 7 : d);
  for (const dow of [...porDia.keys()].sort((a, b) => ordem(a) - ordem(b))) {
    const lista = porDia.get(dow)!.sort((a, b) => a.start.localeCompare(b.start));
    let atual = { ...lista[0]! };
    for (const w of lista.slice(1)) {
      if (w.start <= atual.end) {
        if (w.end > atual.end) atual.end = w.end;
      } else {
        out.push(atual);
        atual = { ...w };
      }
    }
    out.push(atual);
  }
  return out.slice(0, MAX_JANELAS);
}

// ---------------------------------------------------------------------------
// 1. Dados estruturados (schema.org)
// ---------------------------------------------------------------------------

const DIA_SCHEMA: Record<string, number> = {
  sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6,
  su: 0, mo: 1, tu: 2, we: 3, th: 4, fr: 5, sa: 6,
};

function horaSchema(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const m = /^(\d{1,2}):(\d{2})/.exec(v.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  // "23:59:59" e "24:00" fecham o dia; "00:00" de fechamento também.
  if ((h === 23 && min === 59) || (h === 0 && min === 0)) return "23:59";
  return hhmm(h, min);
}

/** "Mo-Fr 08:00-18:00", "Sa 08:00-12:00", "Mo,We,Fr 09:00-17:00". */
function deOpeningHours(texto: string): ScheduleWindow[] {
  const out: ScheduleWindow[] = [];
  for (const parte of texto.split(/[;\n]|(?<=\d)\s*,\s*/)) {
    const m = /^\s*([a-z,\s-]+?)\s+(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})\s*$/i.exec(parte);
    if (!m) continue;
    const ini = horaSchema(m[2]);
    const fim = horaSchema(m[3]);
    if (!ini || !fim) continue;
    for (const d of diasDeAbreviacoes(m[1]!)) out.push({ dow: d, start: ini, end: fim });
  }
  return out;
}

function diasDeAbreviacoes(s: string): number[] {
  const dias: number[] = [];
  for (const pedaco of s.toLowerCase().split(",")) {
    const [a, b] = pedaco.split("-").map((x) => x.trim());
    const da = a ? DIA_SCHEMA[a] : undefined;
    if (da === undefined) continue;
    const db = b ? DIA_SCHEMA[b] : undefined;
    if (db === undefined) {
      dias.push(da);
      continue;
    }
    for (let d = da, n = 0; n < 7; d = (d + 1) % 7, n++) {
      dias.push(d);
      if (d === db) break;
    }
  }
  return dias;
}

function deEspecificacao(spec: Record<string, unknown>): ScheduleWindow[] {
  const ini = horaSchema(spec.opens);
  const fim = horaSchema(spec.closes);
  if (!ini || !fim) return [];
  const brutos = Array.isArray(spec.dayOfWeek) ? spec.dayOfWeek : [spec.dayOfWeek];
  const out: ScheduleWindow[] = [];
  for (const b of brutos) {
    if (typeof b !== "string") continue;
    const nome = b.split("/").pop()!.toLowerCase();
    const d = DIA_SCHEMA[nome];
    if (d !== undefined) out.push({ dow: d, start: ini, end: fim });
  }
  return out;
}

/** Percorre o JSON-LD atrás de `openingHoursSpecification` / `openingHours`. */
function procurar(no: unknown, out: ScheduleWindow[], profundidade = 0): void {
  if (profundidade > 8 || no === null || typeof no !== "object") return;
  if (Array.isArray(no)) {
    for (const x of no) procurar(x, out, profundidade + 1);
    return;
  }
  const o = no as Record<string, unknown>;
  const spec = o.openingHoursSpecification;
  if (spec) {
    for (const s of Array.isArray(spec) ? spec : [spec]) {
      if (s && typeof s === "object") out.push(...deEspecificacao(s as Record<string, unknown>));
    }
  }
  const oh = o.openingHours;
  if (typeof oh === "string") out.push(...deOpeningHours(oh));
  else if (Array.isArray(oh)) for (const s of oh) if (typeof s === "string") out.push(...deOpeningHours(s));
  for (const [k, v] of Object.entries(o)) {
    if (k !== "openingHoursSpecification" && k !== "openingHours") procurar(v, out, profundidade + 1);
  }
}

export function horarioDosDadosEstruturados(html: string): { windows: ScheduleWindow[]; trecho: string } | null {
  const achadas: ScheduleWindow[] = [];
  const trechos: string[] = [];
  for (const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    let json: unknown;
    try {
      json = JSON.parse(m[1]!.trim());
    } catch {
      continue;
    }
    const antes = achadas.length;
    procurar(json, achadas);
    if (achadas.length > antes) trechos.push("dados do site (schema.org)");
  }
  // Microdata: <meta itemprop="openingHours" content="Mo-Fr 08:00-18:00">.
  // Só quando não há JSON-LD: os dois juntos costumam ser cópias divergentes.
  if (achadas.length === 0) for (const m of html.matchAll(/itemprop=["']openingHours["'][^>]*content=["']([^"']+)["']/gi)) {
    const w = deOpeningHours(m[1]!);
    if (w.length) {
      achadas.push(...w);
      trechos.push(m[1]!);
    }
  }
  const windows = arrumar(achadas);
  return windows.length ? { windows, trecho: trechos.join(" · ").slice(0, 300) } : null;
}

// ---------------------------------------------------------------------------
// 2. Texto escrito para gente ler
// ---------------------------------------------------------------------------

/** Nomes dos dias já sem acento. Abreviação só com fronteira de palavra. */
const NOMES_DOS_DIAS: Array<[string, number]> = [
  // português
  ["segunda-feira", 1], ["segunda feira", 1], ["segundas", 1], ["segunda", 1], ["seg", 1],
  ["terca-feira", 2], ["terca feira", 2], ["tercas", 2], ["terca", 2], ["ter", 2],
  ["quarta-feira", 3], ["quarta feira", 3], ["quartas", 3], ["quarta", 3], ["qua", 3],
  ["quinta-feira", 4], ["quinta feira", 4], ["quintas", 4], ["quinta", 4], ["qui", 4],
  ["sexta-feira", 5], ["sexta feira", 5], ["sextas", 5], ["sexta", 5], ["sex", 5],
  ["sabados", 6], ["sabado", 6], ["sab", 6],
  ["domingos", 0], ["domingo", 0], ["dom", 0],
  // español
  ["lunes", 1], ["martes", 2], ["miercoles", 3], ["jueves", 4], ["viernes", 5],
  // english
  ["monday", 1], ["tuesday", 2], ["wednesday", 3], ["thursday", 4], ["friday", 5], ["saturday", 6], ["sunday", 0],
  ["mon", 1], ["tues", 2], ["tue", 2], ["wed", 3], ["thurs", 4], ["thu", 4], ["fri", 5], ["sat", 6], ["sun", 0],
];
const MAPA_DOS_DIAS = new Map(NOMES_DOS_DIAS);
const DIA = `(?:${[...NOMES_DOS_DIAS.map(([n]) => n)]
  .sort((a, b) => b.length - a.length)
  .map((n) => n.replace(/[-\s]/g, "[-\\s]"))
  .join("|")})\\.?`;

const ATE_DIA = "(?:ao|a|ate|-|to|through|thru|al|hasta|a\\s+la)";
const GRUPO_TODOS = "(?:todos\\s+os\\s+dias|todos\\s+los\\s+dias|diariamente|every\\s*day|daily|7\\s+dias\\s+por\\s+semana)";
const GRUPO_UTEIS = "(?:dias\\s+uteis|dias\\s+habiles|weekdays)";
const FECHADO = "(?:fechados?|closed|cerrados?)";
const VINTE_E_QUATRO = "(?:24\\s*(?:h|hs|horas|hours|hrs)\\b)";

/** Uma hora: 8h · 08h30 · 8:30 · 8.30 · 8 · 5pm · 9 a.m. */
const HORA = "(?<!\\d)(\\d{1,2})(?:(?:[:h.]|hs)(\\d{2}))?(?!\\d)\\s*(h\\b|hs\\b|hrs?\\b|horas\\b)?(?:\\s*([ap])\\.?m\\b\\.?)?";
const ATE_HORA = "\\s*(?:as|a|ate|-|to|until|till|hasta\\s+las|hasta|a\\s+las)\\s*";
const FAIXA = `(?:(?:das?|de|from|desde\\s+las?)\\s+)?${HORA}${ATE_HORA}${HORA}`;

const TOKEN = new RegExp(
  [
    `(?<faixaDias>\\b(?:de\\s+|de\\s+la\\s+|from\\s+)?${DIA}\\s*${ATE_DIA}\\s*${DIA})`,
    `(?<todos>\\b${GRUPO_TODOS})`,
    `(?<uteis>\\b${GRUPO_UTEIS})`,
    `(?<dia>\\b${DIA}(?![a-z]))`,
    `(?<vinte>\\b${VINTE_E_QUATRO})`,
    `(?<fechado>\\b${FECHADO}\\b)`,
    `(?<faixa>${FAIXA})`,
  ].join("|"),
  "g",
);

/** A linha fala de dia ou de hora? (para recortar o trecho que o dono confere) */
const TEM_DIA_OU_HORA = new RegExp(TOKEN.source);

function diaDoNome(bruto: string): number | undefined {
  const n = bruto.replace(/\.$/, "").replace(/\s+/g, " ").replace(/ feira$/, "-feira");
  return MAPA_DOS_DIAS.get(n) ?? MAPA_DOS_DIAS.get(n.replace(/-feira$/, ""));
}

function diasDaFaixa(texto: string): number[] {
  const nomes = [...texto.matchAll(new RegExp(DIA, "g"))].map((m) => diaDoNome(m[0]));
  const a = nomes[0];
  const b = nomes[nomes.length - 1];
  if (a === undefined || b === undefined) return [];
  const out: number[] = [];
  for (let d = a, n = 0; n < 7; d = (d + 1) % 7, n++) {
    out.push(d);
    if (d === b) break;
  }
  return out;
}

function horaDe(h: string, m: string | undefined, ampm: string | undefined): [number, number] {
  let hora = Number(h);
  const min = m ? Number(m) : 0;
  if (ampm === "p" && hora < 12) hora += 12;
  if (ampm === "a" && hora === 12) hora = 0;
  return [hora, min];
}

/** Lê as janelas de UM bloco de texto (sem acento, minúsculas). */
export function janelasDoTexto(textoBruto: string): ScheduleWindow[] {
  const texto = semAcento(textoBruto).replace(/[–—]/g, "-");
  const out: ScheduleWindow[] = [];
  let dias: Set<number> | null = null;
  let diasUsados = false;
  let pendentes: Array<[string, string]> = [];
  let fimDosPendentes = 0;
  let fimDoAnterior = 0;
  let anteriorEraDia = false;
  let fimDoAtual = 0;

  const usar = (ini: string, fim: string) => {
    if (dias) {
      for (const d of dias) out.push({ dow: d, start: ini, end: fim });
      diasUsados = true;
    } else {
      pendentes.push([ini, fim]);
      fimDosPendentes = fimDoAtual;
    }
  };
  const novosDias = (lista: number[], inicio: number) => {
    if (lista.length === 0) return;
    const entre = texto.slice(fimDoAnterior, inicio);
    // "segunda, quarta e sexta" — dias seguidos ligados por vírgula/e/y/and/&.
    if (anteriorEraDia && dias && !diasUsados && /^[\s,]*(?:e|y|and|&|,)?[\s,]*$/.test(entre)) {
      for (const d of lista) dias.add(d);
      return;
    }
    dias = new Set(lista);
    diasUsados = false;
    // "das 8h às 18h, de segunda a sexta": a hora veio antes dos dias, na MESMA
    // frase. Separada por ponto ou linha ("Aberto das 8h às 18h. Sábado…"),
    // não é dos dias seguintes — e fica de fora em vez de virar chute.
    if (pendentes.length && /^[^.\n;|]*$/.test(texto.slice(fimDosPendentes, inicio))) {
      for (const [i, f] of pendentes) usar(i, f);
    }
    pendentes = [];
  };

  for (const m of texto.matchAll(TOKEN)) {
    const g = m.groups ?? {};
    const inicio = m.index ?? 0;
    fimDoAtual = inicio + m[0].length;
    let eraDia = false;
    if (g.faixaDias) {
      novosDias(diasDaFaixa(g.faixaDias), inicio);
      eraDia = true;
    } else if (g.todos) {
      novosDias([0, 1, 2, 3, 4, 5, 6], inicio);
      eraDia = true;
    } else if (g.uteis) {
      novosDias([1, 2, 3, 4, 5], inicio);
      eraDia = true;
    } else if (g.dia) {
      const d = diaDoNome(g.dia);
      if (d !== undefined) {
        novosDias([d], inicio);
        eraDia = true;
      }
    } else if (g.vinte) {
      usar("00:00", "23:59");
    } else if (g.fechado) {
      if (dias) diasUsados = true;
    } else if (g.faixa) {
      // Grupos da faixa: [h1, m1, sufixo1, ampm1, h2, m2, sufixo2, ampm2]
      const [h1, m1, s1, a1, h2, m2, s2, a2] = m.slice(m.length - 8);
      // Sem nenhuma marca de hora ("2 a 5"), é número, não horário.
      const temMarca = Boolean(m1 || s1 || a1 || m2 || s2 || a2);
      if (temMarca && h1 && h2) {
        const [hi, mi] = horaDe(h1, m1, a1);
        const [hf, mf] = horaDe(h2, m2, a2 ?? (a1 === "p" && Number(h2) < Number(h1) ? "p" : undefined));
        const ini = hhmm(hi, mi);
        const fim = hhmm(hf, mf);
        if (ini && fim && ini < fim) usar(ini, fim);
      }
    }
    anteriorEraDia = eraDia;
    fimDoAnterior = inicio + m[0].length;
  }
  return arrumar(out);
}

const ROTULO = /horario|funcionamento|atendimento|atendemos|expediente|abert[oa]s?\b|abrimos|aberto|horas de|opening|open\b|hours|atencion|abierto/;

/**
 * Procura o horário no texto de UMA página. Prefere o bloco que tem rótulo
 * ("Horário de funcionamento") na linha ou nas três anteriores.
 */
export function horarioDoTexto(texto: string): { windows: ScheduleWindow[]; trecho: string; comRotulo: boolean } | null {
  const linhas = texto.split("\n").map((l) => l.trim());
  let semRotulo: { windows: ScheduleWindow[]; trecho: string } | null = null;
  for (let i = 0; i < linhas.length; i++) {
    const linha = linhas[i]!;
    if (!linha) continue;
    const rotuloPerto = linhas.slice(Math.max(0, i - 3), i + 1).some((l) => ROTULO.test(semAcento(l)));
    if (rotuloPerto) {
      // O horário costuma vir quebrado em linhas: "Segunda a sexta" / "8h às 18h".
      const bloco = linhas.slice(i, i + 6).filter(Boolean);
      const windows = janelasDoTexto(bloco.join("\n"));
      if (windows.length) {
        const marcadas = bloco.map((l) => TEM_DIA_OU_HORA.test(semAcento(l).replace(/[–—]/g, "-")));
        const de = marcadas.indexOf(true);
        const ate = marcadas.lastIndexOf(true);
        const trecho = de >= 0 ? bloco.slice(de, ate + 1).join(" · ") : bloco.join(" · ");
        return { windows, trecho: trecho.slice(0, 300), comRotulo: true };
      }
    } else if (!semRotulo) {
      const windows = janelasDoTexto(linha);
      if (new Set(windows.map((w) => w.dow)).size >= 2) semRotulo = { windows, trecho: linha.slice(0, 300) };
    }
  }
  return semRotulo ? { ...semRotulo, comRotulo: false } : null;
}

/**
 * O horário do SITE inteiro: dados estruturados de qualquer página primeiro,
 * depois texto com rótulo, depois texto sem rótulo — na ordem em que as páginas
 * foram lidas (a inicial e a de contato vêm antes).
 */
export function horarioDasPaginas(paginas: Array<{ url: string; html?: string; texto: string }>): HorarioDoSite | null {
  for (const p of paginas) {
    const e = p.html ? horarioDosDadosEstruturados(p.html) : null;
    if (e) return { ...e, pagina: p.url, origem: "dados_estruturados" };
  }
  let reserva: HorarioDoSite | null = null;
  for (const p of paginas) {
    const t = horarioDoTexto(p.texto);
    if (!t) continue;
    const achado: HorarioDoSite = { windows: t.windows, trecho: t.trecho, pagina: p.url, origem: "texto" };
    if (t.comRotulo) return achado;
    reserva ??= achado;
  }
  return reserva;
}

/** Lê o que o worker guardou na fonte — jsonb não tem forma garantida. */
export function lerHorarioGuardado(v: unknown): HorarioDoSite | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (!Array.isArray(o.windows)) return null;
  const windows = arrumar(
    o.windows.filter(
      (w): w is ScheduleWindow =>
        !!w &&
        typeof w === "object" &&
        Number.isInteger((w as ScheduleWindow).dow) &&
        (w as ScheduleWindow).dow >= 0 &&
        (w as ScheduleWindow).dow <= 6 &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(String((w as ScheduleWindow).start)) &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(String((w as ScheduleWindow).end)),
    ),
  );
  if (windows.length === 0) return null;
  return {
    windows,
    trecho: typeof o.trecho === "string" ? o.trecho.slice(0, 300) : "",
    ...(typeof o.pagina === "string" ? { pagina: o.pagina } : {}),
    origem: o.origem === "dados_estruturados" ? "dados_estruturados" : "texto",
  };
}

/** Resumo legível: "Seg a Sex 08:00–18:00 · Sáb 08:00–12:00". */
export function resumoDaJornada(
  windows: Array<{ dow: number; start: string; end: string }>,
  rotulos: readonly string[],
  ligacao = "–",
): string {
  // Agrupa dias com as mesmas janelas; dias seguidos viram faixa.
  const ordem = [1, 2, 3, 4, 5, 6, 0];
  const horasDoDia = new Map<number, string>();
  for (const d of ordem) {
    const h = windows.filter((w) => w.dow === d).map((w) => `${w.start}–${w.end}`).join(", ");
    if (h) horasDoDia.set(d, h);
  }
  const grupos: Array<{ dias: number[]; horas: string }> = [];
  for (const d of ordem) {
    const h = horasDoDia.get(d);
    if (!h) continue;
    const ultimo = grupos[grupos.length - 1];
    const anterior = ultimo?.dias[ultimo.dias.length - 1];
    if (ultimo && ultimo.horas === h && anterior !== undefined && ordem.indexOf(anterior) === ordem.indexOf(d) - 1) {
      ultimo.dias.push(d);
    } else {
      grupos.push({ dias: [d], horas: h });
    }
  }
  return grupos
    .map((g) => {
      const a = rotulos[g.dias[0]!] ?? "";
      const b = rotulos[g.dias[g.dias.length - 1]!] ?? "";
      const dias = g.dias.length === 1 ? a : g.dias.length === 2 ? `${a}, ${b}` : `${a}${ligacao}${b}`;
      return `${dias} ${g.horas}`;
    })
    .join(" · ");
}

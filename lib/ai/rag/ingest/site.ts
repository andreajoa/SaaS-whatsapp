/**
 * LER O SITE DO CLIENTE — "cole o endereço e a IA aprende".
 *
 * O dono do negócio não tem um PDF de "perguntas frequentes"; ele tem um site.
 * Este módulo visita o site como um visitante faria (página inicial, o mapa do
 * site e os links internos), tira o texto de cada página e entrega trechos
 * prontos para o indexador — o mesmo caminho dos documentos.
 *
 * ## Segurança (o endereço vem de quem está do outro lado da tela)
 *
 * Buscar uma URL digitada por terceiros, de dentro do servidor, é a porta
 * clássica para alguém pedir `http://169.254.169.254/` ou `http://localhost`
 * e ler o que só a rede interna enxerga. Por isso:
 *  - só `http`/`https`, porta padrão;
 *  - o nome é RESOLVIDO e cada IP é conferido (privado, loopback, link-local,
 *    CGNAT, multicast, IPv6 local) — conferir só o texto do nome não basta,
 *    `meusite.com` pode apontar para `10.0.0.5`;
 *  - redirecionamento é seguido À MÃO e cada salto passa pela mesma conferência;
 *  - limites de tempo, de tamanho por página e de páginas por site.
 */
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

import { horarioDasPaginas, horarioDosDadosEstruturados, type HorarioDoSite } from "@/lib/agenda/horario-do-site";
import { chunkText } from "@/lib/ai/rag/chunker";

export const MAX_PAGINAS_DO_SITE = 30;
const MAX_BYTES_POR_PAGINA = 1_500_000;
const TEMPO_POR_PAGINA_MS = 10_000;
const MAX_SALTOS = 4;
const AGENTE = "AtenzaBot/1.0 (+https://atenza.online) le o site a pedido do dono";

export class ErroDoSite extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ErroDoSite";
  }
}

export interface PaginaLida {
  url: string;
  titulo: string;
  texto: string;
}

export interface Pedaco {
  content: string;
  metadata: Record<string, unknown>;
}

type Resolver = (host: string) => Promise<string[]>;

const resolverPadrao: Resolver = async (host) =>
  (await lookup(host, { all: true, verbatim: true })).map((r) => r.address);

// ---------------------------------------------------------------------------
// Endereço
// ---------------------------------------------------------------------------

/** "meusite.com.br" vira "https://meusite.com.br/". Devolve null se não for endereço. */
export function normalizarEndereco(bruto: string): URL | null {
  let t = bruto.trim();
  if (!t) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(t)) t = `https://${t}`;
  let u: URL;
  try {
    u = new URL(t);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  if (u.username || u.password) return null;
  if (u.port && u.port !== "80" && u.port !== "443") return null;
  const host = u.hostname.toLowerCase();
  // Precisa de um ponto e de um nome que pareça domínio público.
  if (!host.includes(".") || host.endsWith(".local") || host.endsWith(".internal") || host === "localhost") {
    return null;
  }
  u.hash = "";
  return u;
}

/** IPv4/IPv6 que nunca podem ser destino de uma busca vinda de fora. */
export function ipProibido(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) {
    const [a, b] = ip.split(".").map(Number) as [number, number];
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a === 192 && b === 0) return true;
    if (a === 198 && (b === 18 || b === 19)) return true;
    if (a >= 224) return true; // multicast e reservados
    return false;
  }
  if (v === 6) {
    const x = ip.toLowerCase();
    if (x === "::" || x === "::1") return true;
    if (x.startsWith("fe8") || x.startsWith("fe9") || x.startsWith("fea") || x.startsWith("feb")) return true;
    if (x.startsWith("fc") || x.startsWith("fd")) return true;
    if (x.startsWith("ff")) return true;
    const mapeado = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(x);
    if (mapeado) return ipProibido(mapeado[1]!);
    return false;
  }
  return true;
}

async function conferirDestino(u: URL, resolver: Resolver): Promise<void> {
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host)) {
    if (ipProibido(host)) throw new ErroDoSite("endereço não é público");
    return;
  }
  let ips: string[];
  try {
    ips = await resolver(host);
  } catch {
    throw new ErroDoSite(`não encontrei o site ${host} — confira se o endereço está certo`);
  }
  if (ips.length === 0 || ips.some(ipProibido)) throw new ErroDoSite("endereço não é público");
}

// ---------------------------------------------------------------------------
// Busca de uma página
// ---------------------------------------------------------------------------

async function buscar(
  url: URL,
  aceitar: RegExp,
  deps: { fetch: typeof fetch; resolver: Resolver },
): Promise<{ url: URL; corpo: string } | null> {
  let atual = url;
  for (let salto = 0; salto <= MAX_SALTOS; salto++) {
    await conferirDestino(atual, deps.resolver);
    let res: Response;
    try {
      res = await deps.fetch(atual.toString(), {
        method: "GET",
        redirect: "manual",
        signal: AbortSignal.timeout(TEMPO_POR_PAGINA_MS),
        headers: { "user-agent": AGENTE, accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.5" },
      });
    } catch {
      return null;
    }
    if (res.status >= 300 && res.status < 400) {
      const destino = res.headers.get("location");
      if (!destino) return null;
      const prox = normalizarEndereco(new URL(destino, atual).toString());
      if (!prox) return null;
      atual = prox;
      continue;
    }
    if (!res.ok) return null;
    const tipo = res.headers.get("content-type") ?? "";
    if (!aceitar.test(tipo)) return null;
    const corpo = await lerAteOLimite(res);
    return { url: atual, corpo };
  }
  return null;
}

async function lerAteOLimite(res: Response): Promise<string> {
  if (!res.body) return "";
  const leitor = res.body.getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done || !value) break;
    total += value.byteLength;
    if (total > MAX_BYTES_POR_PAGINA) {
      await leitor.cancel().catch(() => undefined);
      break;
    }
    partes.push(value);
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(Buffer.concat(partes));
}

// ---------------------------------------------------------------------------
// HTML → texto
// ---------------------------------------------------------------------------

const ENTIDADES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—",
  aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", atilde: "ã", otilde: "õ",
  acirc: "â", ecirc: "ê", ocirc: "ô", ccedil: "ç", agrave: "à", ntilde: "ñ", uuml: "ü",
  Aacute: "Á", Eacute: "É", Iacute: "Í", Oacute: "Ó", Uacute: "Ú", Atilde: "Ã", Otilde: "Õ",
  Acirc: "Â", Ecirc: "Ê", Ocirc: "Ô", Ccedil: "Ç", Agrave: "À", Ntilde: "Ñ", ordm: "º", ordf: "ª",
  reg: "®", copy: "©", hellip: "…", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", bull: "•",
};

function decodificar(t: string): string {
  return t.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const n = e[1]?.toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
    }
    return ENTIDADES[e] ?? m;
  });
}

export function tituloDoHtml(html: string): string {
  const og = /<meta[^>]+property=["']og:title["'][^>]*content=["']([^"']+)["']/i.exec(html)?.[1];
  const t = og ?? /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "";
  return decodificar(t.replace(/\s+/g, " ").trim()).slice(0, 140);
}

/**
 * O texto que um visitante lê. Fica: títulos, parágrafos, listas, tabelas,
 * rodapé (é onde mora o endereço e o horário). Sai: script, estilo, svg,
 * formulários e o menu repetido.
 */
export function textoDoHtml(html: string): string {
  let h = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|template|iframe|form|select|button)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<nav\b[\s\S]*?<\/nav>/gi, " ");
  // A descrição do site costuma ser o melhor resumo de uma linha do negócio.
  const descricao = /<meta[^>]+name=["']description["'][^>]*content=["']([^"']+)["']/i.exec(html)?.[1];
  h = h
    .replace(/<h([1-6])[^>]*>/gi, (_m, n: string) => `\n\n${"#".repeat(Number(n))} `)
    .replace(/<\/h[1-6]>/gi, "\n")
    .replace(/<li[^>]*>/gi, "\n- ")
    .replace(/<(br|hr)\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|section|article|header|footer|main|aside|li|ul|ol|tr|table|address|blockquote|dd|dt)>/gi, "\n")
    .replace(/<t[dh][^>]*>/gi, " | ")
    .replace(/<a\s[^>]*href=["'](?:tel|mailto):([^"']+)["'][^>]*>/gi, " $1 ")
    .replace(/<[^>]+>/g, " ");
  const linhas = decodificar(h)
    .split("\n")
    .map((l) => l.replace(/[ \t ]+/g, " ").trim())
    .filter((l) => l.length > 0 && l !== "-" && l !== "|");
  // Linhas idênticas repetidas (rodapé de cookies, menus em duplicata) uma vez só.
  const vistas = new Set<string>();
  const unicas: string[] = [];
  for (const l of linhas) {
    const chave = l.toLowerCase();
    if (l.length > 3 && vistas.has(chave)) continue;
    vistas.add(chave);
    unicas.push(l);
  }
  const corpo = unicas.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  return descricao ? `${decodificar(descricao).trim()}\n\n${corpo}` : corpo;
}

/** Links internos (mesmo domínio, sem arquivos nem âncoras). */
export function linksInternos(html: string, base: URL): URL[] {
  const out: URL[] = [];
  const vistos = new Set<string>();
  const rx = /<a\s[^>]*href=["']([^"'#]+)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(html)) !== null) {
    const href = m[1]!.trim();
    if (/^(mailto|tel|javascript|data|whatsapp):/i.test(href)) continue;
    let u: URL;
    try {
      u = new URL(href, base);
    } catch {
      continue;
    }
    if (!mesmoSite(u, base)) continue;
    if (/\.(pdf|jpe?g|png|gif|webp|svg|zip|rar|mp4|mp3|docx?|xlsx?|pptx?|css|js|xml|ico|woff2?)$/i.test(u.pathname)) continue;
    if (/\/(wp-admin|wp-login|login|entrar|cart|carrinho|checkout|minha-conta|my-account|feed)\b/i.test(u.pathname)) continue;
    u.hash = "";
    // Paginação e filtros multiplicam a mesma página — fica só o caminho.
    u.search = "";
    const k = u.toString();
    if (!vistos.has(k)) {
      vistos.add(k);
      out.push(u);
    }
  }
  return out;
}

function mesmoSite(u: URL, base: URL): boolean {
  const a = u.hostname.replace(/^www\./, "");
  const b = base.hostname.replace(/^www\./, "");
  return (u.protocol === "https:" || u.protocol === "http:") && a === b;
}

/** Endereços do sitemap.xml (até 1 nível de índice). */
function urlsDoSitemap(xml: string): string[] {
  return [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => decodificar(m[1]!));
}

/**
 * Prioridade: páginas que costumam ter o que o cliente final pergunta.
 * Sem isto, um blog de 300 posts ocupava as 30 vagas e o "contato" ficava fora.
 */
function prioridade(u: URL): number {
  const p = decodeURIComponent(u.pathname).toLowerCase();
  if (p === "/" || p === "") return 0;
  if (/contato|contact|contacto|sobre|about|quem-somos|nosotros|servi|service|produto|product|preco|preç|price|precio|plano|tabela|faq|pergunta|duvida|horario|atendimento|endereco|onde|unidade|localiza|agend|consulta|tratamento|especialidade|cardapio|menu|delivery|entrega|frete|troca|devolu|politica|pagamento/.test(p)) return 1;
  if (/blog|noticia|news|post|artigo|tag|categoria|category|author|autor|\d{4}\/\d{2}/.test(p)) return 3;
  return 2 + Math.min(p.split("/").filter(Boolean).length, 4) / 10;
}

// ---------------------------------------------------------------------------
// O site inteiro
// ---------------------------------------------------------------------------

export async function lerSite(
  endereco: string,
  deps: { fetch?: typeof fetch; resolver?: Resolver; maxPaginas?: number } = {},
): Promise<{ inicio: string; paginas: PaginaLida[]; horario: HorarioDoSite | null }> {
  const ctx = { fetch: deps.fetch ?? fetch, resolver: deps.resolver ?? resolverPadrao };
  const max = Math.max(1, Math.min(deps.maxPaginas ?? MAX_PAGINAS_DO_SITE, 100));
  const inicial = normalizarEndereco(endereco);
  if (!inicial) throw new ErroDoSite("esse endereço não parece um site — exemplo: www.suaempresa.com.br");

  const home = await buscar(inicial, /html/i, ctx);
  if (!home) {
    throw new ErroDoSite(
      "não consegui abrir o site — confira o endereço e se ele abre no navegador sem senha",
    );
  }
  const base = home.url;

  // Fila: links da página inicial + sitemap.
  const candidatos = new Map<string, URL>();
  for (const u of linksInternos(home.corpo, base)) candidatos.set(u.toString(), u);
  for (const caminho of ["/sitemap.xml", "/sitemap_index.xml"]) {
    const sm = await buscar(new URL(caminho, base), /xml|text\/plain/i, ctx).catch(() => null);
    if (!sm) continue;
    let locs = urlsDoSitemap(sm.corpo);
    // Índice de sitemaps: abre os 3 primeiros filhos.
    if (locs.length > 0 && locs.every((l) => /\.xml(\.gz)?$/i.test(l))) {
      const filhos: string[] = [];
      for (const filho of locs.slice(0, 3)) {
        const fu = normalizarEndereco(filho);
        if (!fu || !mesmoSite(fu, base)) continue;
        const f = await buscar(fu, /xml|text\/plain/i, ctx).catch(() => null);
        if (f) filhos.push(...urlsDoSitemap(f.corpo));
      }
      locs = filhos;
    }
    for (const l of locs.slice(0, 500)) {
      const u = normalizarEndereco(l);
      if (u && mesmoSite(u, base)) {
        u.search = "";
        candidatos.set(u.toString(), u);
      }
    }
    break;
  }
  candidatos.delete(base.toString());

  const fila = [...candidatos.values()].sort((a, b) => prioridade(a) - prioridade(b));
  const paginas: PaginaLida[] = [
    { url: base.toString(), titulo: tituloDoHtml(home.corpo), texto: textoDoHtml(home.corpo) },
  ];
  const textosVistos = new Set([paginas[0]!.texto]);
  // Horário de atendimento em dados estruturados (schema.org) — só o HTML tem.
  // Guardado na hora para não segurar o HTML de 30 páginas na memória.
  const estruturados: HorarioDoSite[] = [];
  const anotarEstruturado = (html: string, url: string) => {
    const e = horarioDosDadosEstruturados(html);
    if (e) estruturados.push({ ...e, pagina: url, origem: "dados_estruturados" });
  };
  anotarEstruturado(home.corpo, base.toString());

  // 4 de cada vez: rápido o bastante e gentil com o servidor do cliente.
  for (let i = 0; i < fila.length && paginas.length < max; i += 4) {
    const lote = fila.slice(i, i + 4);
    const lidas = await Promise.all(lote.map((u) => buscar(u, /html/i, ctx).catch(() => null)));
    for (const r of lidas) {
      if (!r || paginas.length >= max) continue;
      const texto = textoDoHtml(r.corpo);
      if (texto.length < 40 || textosVistos.has(texto)) continue;
      textosVistos.add(texto);
      paginas.push({ url: r.url.toString(), titulo: tituloDoHtml(r.corpo), texto });
      anotarEstruturado(r.corpo, r.url.toString());
    }
  }

  const util = paginas.filter((p) => p.texto.length >= 40);
  if (util.length === 0) {
    throw new ErroDoSite(
      "o site abriu, mas não tem texto para ler (pode ser feito só de imagens ou montado por aplicativo). Cole o texto em \"Documento\".",
    );
  }
  // O que o site diz do horário vira SUGESTÃO para a agenda (o dono confirma).
  return { inicio: base.toString(), paginas: util, horario: estruturados[0] ?? horarioDasPaginas(util) };
}

/** As páginas lidas, em trechos — cada trecho sabe de qual página veio. */
export function pedacosDoSite(paginas: PaginaLida[]): Pedaco[] {
  const out: Pedaco[] = [];
  for (const p of paginas) {
    const cabecalho = `Página do site: ${p.titulo || p.url}\nEndereço: ${p.url}\n\n`;
    for (const c of chunkText(p.texto, { maxChars: 1600, overlapChars: 200 })) {
      out.push({
        content: cabecalho + c,
        metadata: { source_type: "site", url: p.url, titulo: p.titulo },
      });
    }
  }
  return out;
}

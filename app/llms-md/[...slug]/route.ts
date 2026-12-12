import { caminhoDaPagina, PAGINAS_DE_PAIS } from "@/lib/marketing/paises-seo";
import { DIAS_DE_TRIAL, instalacaoCobra } from "@/lib/billing/planos";
import { marcaDaSaida } from "@/lib/branding/saida";
import { env } from "@/lib/env";
import { artigoPorCaminho, type Artigo } from "@/lib/marketing/artigos";
import {
  PAGES_SEO,
  type FatoChave,
  type PaginaSeo,
  type TabelaComparativa,
} from "@/lib/marketing/conteudo-seo";

export const dynamic = "force-dynamic";

function escMdCell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\r?\n/g, " ").trim();
}

function renderMarkdownTable(tabela: TabelaComparativa): string {
  const header = `| ${tabela.colunas.map(escMdCell).join(" | ")} |`;
  const sep = `| ${tabela.colunas.map(() => "---").join(" | ")} |`;
  const rows = tabela.linhas.map((row) => `| ${row.map(escMdCell).join(" | ")} |`);
  return [
    ...(tabela.titulo ? [`## ${tabela.titulo}`, ""] : []),
    ...(tabela.legenda ? [`_${tabela.legenda}_`, ""] : []),
    header,
    sep,
    ...rows,
  ].join("\n");
}

function renderKeyFacts(fatos: readonly FatoChave[], heading: string): string {
  if (!fatos.length) return "";
  return [`## ${heading}`, "", ...fatos.map((f) => `- **${f.rotulo}:** ${f.valor}`)].join("\n");
}

function renderPaginaSeoMd(raw: PaginaSeo, nome: string, base: string): string {
  const p = JSON.parse(JSON.stringify(raw).replaceAll("{marca}", nome)) as PaginaSeo;
  const canonical = new URL(`/${p.slug}`, base).toString();
  const mdUrl = new URL(`/llms-md/${p.slug}`, base).toString();
  const blocks: string[] = [
    `# ${p.headline}`,
    "",
    `> ${p.resumoCitavel ?? p.intro}`,
    "",
    `- **Title:** ${p.title}`,
    `- **Canonical URL:** ${canonical}`,
    `- **Markdown Mirror:** ${mdUrl}`,
    `- **Summary:** ${p.description}`,
  ];

  if (p.resumoCitavel) {
    blocks.push("", p.intro);
  }
  if (p.fatosChave?.length) {
    blocks.push("", renderKeyFacts(p.fatosChave, "Fatos verificáveis"));
  }
  if (p.tabelaComparativa) {
    blocks.push("", renderMarkdownTable(p.tabelaComparativa));
  }
  for (const sec of p.sections) {
    blocks.push("", `## ${sec.title}`, "", ...sec.paragraphs.flatMap((par) => [par, ""]));
    if (sec.bullets?.length) {
      blocks.push(...sec.bullets.map((b) => `- ${b}`));
    }
  }
  if (p.faq.length) {
    blocks.push(
      "",
      "## Perguntas frequentes",
      "",
      ...p.faq.flatMap((f) => [`### ${f.question}`, f.answer, ""]),
    );
  }
  return (
    blocks
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim() + "\n"
  );
}

function renderArtigoMd(raw: Artigo, nome: string, base: string): string {
  const a = JSON.parse(JSON.stringify(raw).replaceAll("{marca}", nome)) as Artigo;
  const canonical = new URL(a.caminho, base).toString();
  const mdUrl = new URL(`/llms-md${a.caminho}`, base).toString();
  const isEn = a.idioma === "en";
  const blocks: string[] = [
    `# ${a.h1}`,
    "",
    `> ${a.resumoCitavel ?? a.intro}`,
    "",
    `- **Canonical URL:** ${canonical}`,
    `- **Markdown Mirror:** ${mdUrl}`,
    `- **Title:** ${a.title}`,
    `- **Updated:** ${a.atualizado}`,
    `- **Language:** ${a.hreflang}`,
  ];

  if (a.resumoCitavel) {
    blocks.push("", a.intro);
  }
  if (a.fatosChave?.length) {
    blocks.push("", renderKeyFacts(a.fatosChave, isEn ? "Key facts" : "Datos clave"));
  }
  if (a.tabelaComparativa) {
    blocks.push("", renderMarkdownTable(a.tabelaComparativa));
  }
  for (const sec of a.sections) {
    blocks.push("", `## ${sec.title}`, "", ...sec.paragraphs.flatMap((par) => [par, ""]));
    if (sec.bullets?.length) {
      blocks.push(...sec.bullets.map((b) => `- ${b}`));
    }
  }
  if (a.faq.length) {
    blocks.push(
      "",
      isEn ? "## Frequently asked questions" : "## Preguntas frecuentes",
      "",
      ...a.faq.flatMap((f) => [`### ${f.question}`, f.answer, ""]),
    );
  }
  if (a.fontes.length) {
    blocks.push(
      "",
      isEn ? "## Sources" : "## Fuentes",
      "",
      ...a.fontes.map((f) => `- [${f.rotulo}](${new URL(f.href, base).toString()})`),
    );
  }
  return (
    blocks
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim() + "\n"
  );
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string[] }> }) {
  if (!instalacaoCobra()) {
    return new Response("Not Found\n", {
      status: 404,
      headers: { "content-type": "text/markdown; charset=utf-8" },
    });
  }

  const { slug } = await params;
  const normalized = slug.join("/").replace(/\.md$/i, "");
  const { nome } = await marcaDaSaida(null);
  const base = env.NEXT_PUBLIC_APP_URL;

  const pais = PAGINAS_DE_PAIS.find(p => caminhoDaPagina(p) === "/" + normalized);
  if (pais) {
    const texto = [
      "# " + pais.title,
      new URL(caminhoDaPagina(pais), base).toString(),
      pais.intro,
      `El plan Esencial permite reservar citas por WhatsApp con Google Calendar. La prueba de ${DIAS_DE_TRIAL} días requiere tarjeta y se renueva automáticamente salvo cancelación. El uso de IA y los posibles cargos de Meta se pagan aparte.`,
      ...pais.sections.flatMap(sec => ["## " + sec.title, ...sec.paragraphs, ...(sec.bullets ?? [])]),
      ...pais.faq.flatMap(item => ["## " + item.question, item.answer]),
    ].join("\n\n").replaceAll("{marca}", nome);
    return new Response(texto, { headers: { "content-type": "text/markdown; charset=utf-8" } });
  }
  const paginaSeo = PAGES_SEO.find((p) => p.slug === normalized);
  if (paginaSeo) {
    return new Response(renderPaginaSeoMd(paginaSeo, nome, base), {
      headers: {
        "content-type": "text/markdown; charset=utf-8",
        "cache-control": "public, max-age=3600",
      },
    });
  }

  const artigo = artigoPorCaminho(`/${normalized}`);
  if (artigo) {
    return new Response(renderArtigoMd(artigo, nome, base), {
      headers: {
        "content-type": "text/markdown; charset=utf-8",
        "cache-control": "public, max-age=3600",
      },
    });
  }

  return new Response("Not Found\n", {
    status: 404,
    headers: { "content-type": "text/markdown; charset=utf-8" },
  });
}

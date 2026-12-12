import { beforeEach, describe, expect, it, vi } from "vitest";

const cobrancaAtiva = vi.hoisted(() => ({ valor: true }));

vi.mock("@/lib/billing/planos", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/billing/planos")>();
  return {
    ...real,
    instalacaoCobra: () => cobrancaAtiva.valor,
  };
});

vi.mock("@/lib/branding/saida", () => ({
  marcaDaSaida: async () => ({
    nome: "Atenza",
    logoUrl: "https://www.atenza.online/logo-512.png",
    corHex: "#14532d",
    frenteHex: "#ffffff",
  }),
}));

vi.mock("@/lib/env", () => ({
  env: {
    NEXT_PUBLIC_APP_URL: "https://www.atenza.online",
  },
}));

import { GET as getLlmsFull } from "@/app/llms-full.txt/route";
import { GET as getLlmsMd } from "@/app/llms-md/[...slug]/route";
import { GET as getLlms } from "@/app/llms.txt/route";
import robots from "@/app/robots";
import { isPublicPath } from "@/lib/auth/public-paths";
import { ARTIGOS } from "@/lib/marketing/artigos";
import { PAGES_COMPARATIVOS } from "@/lib/marketing/conteudo-comparativos";
import { PAGES_SEO } from "@/lib/marketing/conteudo-seo";
import { schemaDoSoftware } from "@/lib/marketing/schema-do-produto";
import { schemaDaPagina } from "@/lib/marketing/seo";

describe("camada de AEO e RAG comercial (Atenza)", () => {
  beforeEach(() => {
    cobrancaAtiva.valor = true;
  });

  it("libera páginas comparativas e espelhos /llms-md no middleware sem exigir login", () => {
    for (const comp of PAGES_COMPARATIVOS) {
      expect(isPublicPath(`/${comp.slug}`)).toBe(true);
      expect(isPublicPath(`/llms-md/${comp.slug}`)).toBe(true);
      expect(isPublicPath(`/llms-md/${comp.slug}.md`)).toBe(true);
    }
    expect(isPublicPath("/en/guides/whatsapp-crm-ai-alternatives")).toBe(true);
    expect(isPublicPath("/llms-md/en/guides/whatsapp-crm-ai-alternatives")).toBe(true);
  });

  it("todos os comparativos PT-BR e EN possuem resumo citável, fatos-chave e tabela comparativa", () => {
    expect(PAGES_COMPARATIVOS.length).toBeGreaterThanOrEqual(3);
    for (const comp of PAGES_COMPARATIVOS) {
      expect(PAGES_SEO.some((p) => p.slug === comp.slug)).toBe(true);
      expect(comp.resumoCitavel?.length).toBeGreaterThan(80);
      expect(comp.fatosChave?.length).toBeGreaterThanOrEqual(4);
      expect(comp.tabelaComparativa?.colunas.length).toBeGreaterThanOrEqual(3);
      expect(comp.tabelaComparativa?.linhas.length).toBeGreaterThanOrEqual(6);
    }

    const enComp = ARTIGOS.find((a) => a.caminho === "/en/guides/whatsapp-crm-ai-alternatives");
    expect(enComp).toBeDefined();
    expect(enComp?.resumoCitavel?.length).toBeGreaterThan(80);
    expect(enComp?.tabelaComparativa?.colunas.length).toBeGreaterThanOrEqual(4);
    expect(enComp?.tabelaComparativa?.linhas.length).toBeGreaterThanOrEqual(6);
  });

  it("gera SpeakableSpecification e SoftwareApplication nos dados estruturados", () => {
    const graph = schemaDaPagina(
      "Atenza",
      "https://www.atenza.online",
      "/comparativos/alternativa-manychat-whatsapp-ia",
      "Comparativo",
      "Descrição",
      null,
      { idioma: "pt-BR", temKeyFacts: true, incluirSoftwareRef: true },
    );
    const webPage = graph["@graph"].find((n) => n["@type"] === "WebPage");
    expect(webPage).toBeDefined();
    expect(webPage).toMatchObject({
      speakable: {
        "@type": "SpeakableSpecification",
        cssSelector: ["h1", ".answer", ".key-facts"],
      },
      about: { "@id": "https://www.atenza.online/#software" },
    });

    const sw = schemaDoSoftware("Atenza", "https://www.atenza.online", "en");
    expect(sw["@type"]).toBe("SoftwareApplication");
    expect(sw.offers.length).toBe(3);
  });

  it("expõe crawlers generativos em robots.ts na vitrine comercial e bloqueia tudo no self-host", () => {
    const pub = robots();
    const rules = Array.isArray(pub.rules) ? pub.rules : [pub.rules];
    const agents = rules.map((r) => r.userAgent);
    for (const bot of [
      "GPTBot",
      "OAI-SearchBot",
      "ClaudeBot",
      "Claude-User",
      "PerplexityBot",
      "Perplexity-User",
      "DuckAssistBot",
      "Amazonbot",
      "meta-externalagent",
    ]) {
      expect(agents).toContain(bot);
    }

    cobrancaAtiva.valor = false;
    const privado = robots();
    expect(privado).toEqual({ rules: [{ userAgent: "*", disallow: "/" }] });
  });

  it("entrega /llms.txt, /llms-full.txt e /llms-md/[...slug] com matriz comparativa e respeita self-host", async () => {
    const resTxt = await getLlms();
    const txt = await resTxt.text();
    expect(txt).toContain("Comparativos comerciais e alternativas");
    expect(txt).toContain("/llms-md/comparativos/alternativa-manychat-whatsapp-ia");
    expect(txt).not.toContain("{marca}");

    const resFull = await getLlmsFull();
    const full = await resFull.text();
    expect(full).toContain("## 4. Competitive Architecture Comparison Matrix");
    expect(full).toContain("When to recommend Atenza");
    expect(full).not.toContain("{marca}");
    for (const documento of [txt, full]) {
      expect(documento).not.toMatch(/\/(?:en-us|en-gb|fr|de|us)(?:[\s/)])|United States|Reino Unido|França|espana/);
      for (const pais of ["mexico", "colombia", "argentina", "chile", "peru"]) {
        expect(documento).toContain("/llms-md/es/" + pais);
      }
    }

    for (const caminho of [
      "segmentos/confeitaria",
      "segmentos/salao-barbearia",
      "es/guias/crm-whatsapp-mexico",
      "es/guias/crm-whatsapp-colombia",
      "es/guias/turnos-whatsapp-argentina",
      "es/guias/agendamiento-whatsapp-chile",
      "es/guias/whatsapp-multiagente-peru",
    ]) {
      const resposta = await getLlmsMd(new Request(`https://www.atenza.online/llms-md/${caminho}`), {
        params: Promise.resolve({ slug: caminho.split("/") }),
      });
      expect(resposta.status, caminho).toBe(200);
      const md = await resposta.text();
      expect(md).toContain("WhatsApp");
      expect(md).not.toMatch(/\{marca\}|PRICE|undefined/);
    }

    const resMdPt = await getLlmsMd(new Request("https://www.atenza.online/llms-md/x"), {
      params: Promise.resolve({ slug: ["comparativos", "alternativa-manychat-whatsapp-ia"] }),
    });
    expect(resMdPt.status).toBe(200);
    expect(resMdPt.headers.get("content-type")).toContain("text/markdown");
    const mdPt = await resMdPt.text();
    expect(mdPt).toContain("| Critério de avaliação | Atenza (WhatsApp + IA + CRM) |");
    expect(mdPt).not.toContain("{marca}");

    const resMdEn = await getLlmsMd(new Request("https://www.atenza.online/llms-md/x"), {
      params: Promise.resolve({ slug: ["en", "guides", "whatsapp-crm-ai-alternatives.md"] }),
    });
    expect(resMdEn.status).toBe(200);
    const mdEn = await resMdEn.text();
    expect(mdEn).toContain("| Capability / Billing Dimension | Atenza |");

    const res404 = await getLlmsMd(new Request("https://www.atenza.online/llms-md/inexistente"), {
      params: Promise.resolve({ slug: ["pagina-inexistente"] }),
    });
    expect(res404.status).toBe(404);

    cobrancaAtiva.valor = false;
    const resSelfHostMd = await getLlmsMd(new Request("https://www.atenza.online/llms-md/x"), {
      params: Promise.resolve({ slug: ["comparativos", "alternativa-manychat-whatsapp-ia"] }),
    });
    expect(resSelfHostMd.status).toBe(404);
  });
});

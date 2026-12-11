import { describe, expect, it } from "vitest";

import {
  ErroDoSite,
  ipProibido,
  lerSite,
  linksInternos,
  normalizarEndereco,
  pedacosDoSite,
  textoDoHtml,
} from "@/lib/ai/rag/ingest/site";
import { limiarParaOModelo, MODELO_DE_EMBEDDING, MODELO_DE_EMBEDDING_GEMINI } from "@/lib/ai/embeddings/chave";
import { canonizarTipoDeFonte, ePorEndereco } from "@/lib/ai/rag/tipos-de-fonte";

const publico = async () => ["93.184.216.34"];

function site(paginas: Record<string, { status?: number; tipo?: string; corpo?: string; local?: string }>) {
  const pedidas: string[] = [];
  const f = (async (url: string) => {
    pedidas.push(url);
    const p = paginas[url];
    if (!p) return new Response("nao", { status: 404 });
    return new Response(p.corpo ?? "", {
      status: p.status ?? 200,
      headers: { "content-type": p.tipo ?? "text/html; charset=utf-8", ...(p.local ? { location: p.local } : {}) },
    });
  }) as typeof fetch;
  return { f, pedidas };
}

describe("endereço colado pelo dono", () => {
  it("aceita o jeito que as pessoas escrevem", () => {
    expect(normalizarEndereco("clinicasorriso.com.br")?.toString()).toBe("https://clinicasorriso.com.br/");
    expect(normalizarEndereco("  https://www.loja.com/servicos#x ")?.toString()).toBe("https://www.loja.com/servicos");
  });
  it("recusa o que não é site público", () => {
    for (const ruim of ["", "oi", "localhost", "ftp://a.com", "http://a.com:8080", "https://user:senha@a.com", "intranet.local"]) {
      expect(normalizarEndereco(ruim)).toBeNull();
    }
  });
  it("IP interno nunca é destino", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "169.254.169.254", "172.20.0.1", "192.168.0.10", "100.64.0.1", "::1", "fd00::1", "::ffff:10.0.0.1"]) {
      expect(ipProibido(ip)).toBe(true);
    }
    expect(ipProibido("93.184.216.34")).toBe(false);
  });
});

describe("leitura do site", () => {
  it("lê a página inicial, segue links internos priorizando contato/serviços e ignora outros domínios", async () => {
    const { f, pedidas } = site({
      "https://exemplo.com.br/": {
        corpo: `<html><head><title>Clínica Sorriso | Dentista</title><meta name="description" content="Dentista em Santana de Parnaíba"></head>
          <body><nav><a href="/blog/post-1">Blog</a></nav>
          <h1>Clínica Sorriso</h1><p>Clareamento e implantes.</p>
          <a href="/contato">Contato</a><a href="https://facebook.com/x">FB</a><a href="/foto.jpg">foto</a>
          <a href="/blog/post-1">post</a><script>var x=1</script></body></html>`,
      },
      "https://exemplo.com.br/contato": {
        corpo: "<h2>Contato</h2><p>Rua das Flores, 120. Atendemos de segunda a sexta das 8h às 18h. Telefone (11) 4000-0000.</p>",
      },
      "https://exemplo.com.br/blog/post-1": { corpo: "<p>Um post de blog qualquer com texto suficiente para ser lido pela IA sem problema.</p>" },
    });
    const r = await lerSite("exemplo.com.br", { fetch: f, resolver: publico });
    expect(r.paginas.map((p) => p.url)).toEqual([
      "https://exemplo.com.br/",
      "https://exemplo.com.br/contato",
      "https://exemplo.com.br/blog/post-1",
    ]);
    expect(r.paginas[0]!.titulo).toBe("Clínica Sorriso | Dentista");
    expect(r.paginas[0]!.texto).toContain("Dentista em Santana de Parnaíba");
    expect(r.paginas[0]!.texto).not.toContain("var x");
    expect(pedidas.some((u) => u.includes("facebook"))).toBe(false);
    expect(pedidas.some((u) => u.endsWith(".jpg"))).toBe(false);

    const pedacos = pedacosDoSite(r.paginas);
    expect(pedacos.length).toBeGreaterThanOrEqual(3);
    expect(pedacos.find((p) => p.metadata.url === "https://exemplo.com.br/contato")?.content).toContain("8h às 18h");
  });

  it("redirecionamento para endereço interno é recusado", async () => {
    const { f } = site({ "https://exemplo.com.br/": { status: 302, local: "http://169.254.169.254/latest" } });
    await expect(lerSite("exemplo.com.br", { fetch: f, resolver: publico })).rejects.toBeInstanceOf(ErroDoSite);
  });

  it("domínio que resolve para IP interno é recusado", async () => {
    const { f, pedidas } = site({ "https://exemplo.com.br/": { corpo: "<p>oi</p>" } });
    await expect(
      lerSite("exemplo.com.br", { fetch: f, resolver: async () => ["10.0.0.5"] }),
    ).rejects.toThrow(/público/);
    expect(pedidas).toHaveLength(0);
  });

  it("site que não abre vira mensagem que o dono entende", async () => {
    const { f } = site({});
    await expect(lerSite("exemplo.com.br", { fetch: f, resolver: publico })).rejects.toThrow(/não consegui abrir o site/);
  });

  it("usa o sitemap quando a página inicial não tem links", async () => {
    const { f } = site({
      "https://exemplo.com.br/": { corpo: "<h1>Pizzaria</h1><p>A melhor pizza do bairro, feita no forno a lenha.</p>" },
      "https://exemplo.com.br/sitemap.xml": {
        tipo: "application/xml",
        corpo: "<urlset><url><loc>https://exemplo.com.br/cardapio</loc></url><url><loc>https://outro.com/x</loc></url></urlset>",
      },
      "https://exemplo.com.br/cardapio": { corpo: "<h2>Cardápio</h2><ul><li>Margherita R$ 49</li><li>Calabresa R$ 52</li></ul><p>Entregamos até 5 km.</p>" },
    });
    const r = await lerSite("exemplo.com.br", { fetch: f, resolver: publico });
    expect(r.paginas.map((p) => p.url)).toContain("https://exemplo.com.br/cardapio");
    expect(r.paginas.find((p) => p.url.endsWith("/cardapio"))!.texto).toContain("Margherita R$ 49");
  });
});

describe("html → texto", () => {
  it("mantém títulos, listas e telefone de link; tira menu e entidades", () => {
    const t = textoDoHtml(
      `<nav>Início Sobre</nav><h2>Preços</h2><ul><li>Consulta R&#36; 150</li></ul><a href="tel:+551140000000">Ligue</a><p>Caf&eacute; &amp; p&atilde;o</p>`,
    );
    expect(t).toContain("## Preços");
    expect(t).toContain("- Consulta R$ 150");
    expect(t).toContain("+551140000000");
    expect(t).toContain("Café & pão");
    expect(t).not.toContain("Início Sobre");
  });
  it("links internos sem query, sem arquivos e sem login", () => {
    const base = new URL("https://www.a.com/");
    const ls = linksInternos(
      `<a href="/servicos?page=2">s</a><a href="https://a.com/sobre">s</a><a href="/wp-admin/x">x</a><a href="mailto:a@a.com">m</a><a href="/doc.pdf">p</a>`,
      base,
    ).map(String);
    expect(ls).toEqual(["https://www.a.com/servicos", "https://a.com/sobre"]);
  });
});

describe("tipo de material e limiar", () => {
  it("site é um tipo por endereço", () => {
    expect(canonizarTipoDeFonte("website")).toBe("site");
    expect(ePorEndereco("site")).toBe(true);
    expect(ePorEndereco("faq")).toBe(false);
  });
  it("o limiar calibrado do OpenAI não muda; o do Gemini sobe para o vão medido", () => {
    expect(limiarParaOModelo(0.4, MODELO_DE_EMBEDDING)).toBe(0.4);
    expect(limiarParaOModelo(0.4, MODELO_DE_EMBEDDING_GEMINI)).toBeCloseTo(0.68);
    expect(limiarParaOModelo(0.6, MODELO_DE_EMBEDDING_GEMINI)).toBeCloseTo(0.78);
  });
});

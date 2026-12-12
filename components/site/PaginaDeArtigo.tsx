import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";

import { CabecalhoDoSite } from "@/components/site/CabecalhoDoSite";
import { RodapeDoSite } from "@/components/site/RodapeDoSite";
import styles from "@/components/site/solucoes.module.css";
import { instalacaoCobra } from "@/lib/billing/planos";
import { marcaDaSaida } from "@/lib/branding/saida";
import { env } from "@/lib/env";
import { artigoPorCaminho, type Artigo } from "@/lib/marketing/artigos";
import { schemaDoSoftware } from "@/lib/marketing/schema-do-produto";
import { jsonLdSeguro, metadadosPublicos, schemaDaPagina, schemaDoFaq } from "@/lib/marketing/seo";
import { mercadoDoPais, moedasCobraveis } from "@/lib/mercado/paises";

function comMarca(a: Artigo, marca: string): Artigo {
  return JSON.parse(JSON.stringify(a).replaceAll("{marca}", marca)) as Artigo;
}

export async function metadadosDoArtigo(caminho: string) {
  const bruto = artigoPorCaminho(caminho);
  if (!bruto || !instalacaoCobra()) return { robots: { index: false, follow: false } };
  const marca = await marcaDaSaida(null);
  const a = comMarca(bruto, marca.nome);
  const meta = metadadosPublicos({
    nome: marca.nome,
    titulo: a.title,
    descricao: a.description,
    caminho: a.caminho,
    base: env.NEXT_PUBLIC_APP_URL,
    idioma: a.idioma,
  });
  return {
    ...meta,
    alternates: {
      ...meta.alternates,
      types: {
        "text/markdown": new URL(`/llms-md${a.caminho}`, env.NEXT_PUBLIC_APP_URL).toString(),
      },
    },
    openGraph: { ...meta.openGraph, type: "article", locale: a.hreflang.replace("-", "_") },
  };
}

/** Guia de compra por país / comparativo internacional: WebPage + Article + SoftwareApplication + FAQPage. */
export async function PaginaDeArtigo({ caminho }: { readonly caminho: string }) {
  const cobrando = instalacaoCobra();
  if (!cobrando) notFound();
  const bruto = artigoPorCaminho(caminho);
  if (!bruto) notFound();
  const marca = await marcaDaSaida(null);
  const a = comMarca(bruto, marca.nome);
  const base = env.NEXT_PUBLIC_APP_URL;
  const url = new URL(a.caminho, base).toString();
  const inicio = new URL("/", base).toString();
  const temKeyFacts = Boolean(a.fatosChave && a.fatosChave.length > 0);
  const paginaSchema = schemaDaPagina(
    marca.nome,
    base,
    a.caminho,
    a.title,
    a.description,
    marca.logoUrl,
    {
      idioma: a.hreflang,
      temKeyFacts,
      incluirSoftwareRef: cobrando,
    },
  );
  const dados = {
    "@context": "https://schema.org",
    "@graph": [
      ...paginaSchema["@graph"],
      {
        "@type": "Article",
        "@id": `${url}#article`,
        mainEntityOfPage: { "@id": `${url}#page` },
        headline: a.h1,
        description: a.description,
        inLanguage: a.hreflang,
        url,
        dateModified: a.modificadoEm ?? "2026-12-06",
        author: { "@id": `${inicio}#organization`, "@type": "Organization", name: marca.nome },
        publisher: { "@id": `${inicio}#organization`, "@type": "Organization", name: marca.nome },
        ...(cobrando ? { about: { "@id": `${inicio}#software` } } : {}),
      },
      ...(cobrando ? [schemaDoSoftware(marca.nome, base, a.idioma, mercadoDoPais(a.pais))] : []),
      schemaDoFaq(base, a.caminho, a.faq),
    ],
  };
  const en = a.idioma === "en";
  return (
    <div className={styles.page} lang={a.hreflang}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdSeguro(dados) }}
      />
      <CabecalhoDoSite nome={marca.nome} idioma={a.idioma} />
      <main id="conteudo" className={styles.reading} style={{ display: "block", paddingBlock: 48 }}>
        <article style={{ maxWidth: a.tabelaComparativa ? 960 : 760 }}>
          <p className={styles.eyebrow}>
            {en ? "Guide" : "Guía"} · {a.atualizado}
          </p>
          <h1>{a.h1}</h1>
          {a.resumoCitavel ? (
            <>
              <p className={styles.intro}>{a.intro}</p>
              <div className={styles.answerBox}>
                <span className={styles.answerLabel}>
                  {en ? "Executive summary" : "Resumen directo"}
                </span>
                <p className={`answer ${styles.answerLead}`}>{a.resumoCitavel}</p>
              </div>
            </>
          ) : (
            <p className={`answer ${styles.intro}`}>{a.intro}</p>
          )}
          {a.fatosChave && a.fatosChave.length > 0 && (
            <section className={styles.chapter} style={{ marginTop: 32 }}>
              <h2>{en ? "Key facts" : "Datos clave"}</h2>
              <dl className={`key-facts ${styles.keyFacts}`}>
                {a.fatosChave.map((f) => (
                  <div key={f.rotulo}>
                    <dt>{f.rotulo}</dt>
                    <dd>{f.valor}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          {a.tabelaComparativa && (
            <section className={styles.chapter}>
              <h2>
                {a.tabelaComparativa.titulo ?? (en ? "Comparison matrix" : "Tabla comparativa")}
              </h2>
              <div className={styles.tableWrap}>
                <table className={styles.comparisonTable}>
                  {a.tabelaComparativa.legenda && <caption>{a.tabelaComparativa.legenda}</caption>}
                  <thead>
                    <tr>
                      {a.tabelaComparativa.colunas.map((col) => (
                        <th key={col} scope="col">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {a.tabelaComparativa.linhas.map((linha) => (
                      <tr key={linha[0]}>
                        {linha.map((celula, idx) =>
                          idx === 0 ? (
                            <th key={`${linha[0]}-${idx}`} scope="row">
                              {celula}
                            </th>
                          ) : (
                            <td key={`${linha[0]}-${idx}`}>{celula}</td>
                          ),
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          {a.sections.map((s) => (
            <section key={s.title} className={styles.chapter}>
              <h2>{s.title}</h2>
              {s.paragraphs.map((p) => (
                <p key={p}>{p}</p>
              ))}
              {s.bullets && (
                <ul>
                  {s.bullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
          <section className={styles.faq}>
            <h2>{en ? "Frequently asked questions" : "Preguntas frecuentes"}</h2>
            {a.faq.map((f) => (
              <details key={f.question}>
                <summary>{f.question}</summary>
                <p>{f.answer}</p>
              </details>
            ))}
          </section>
          <section className={styles.chapter}>
            <h2>{en ? "Sources" : "Fuentes"}</h2>
            <ul>
              {a.fontes.map((f) => (
                <li key={f.href}>
                  <a href={f.href} target="_blank" rel="noopener noreferrer">
                    {f.rotulo}
                  </a>
                </li>
              ))}
            </ul>
          </section>
          <section className={styles.cta}>
            <h2>{a.cta.texto}</h2>
            <div className={styles.actions}>
              <Link href={a.idioma === "es" && moedasCobraveis().has(mercadoDoPais(a.pais).moeda) && /^\/es\/[a-z]+$/.test(a.cta.href) ? a.cta.href + "#precios" : a.cta.href} className={styles.primary}>
                {a.cta.rotulo}
                <ArrowRight size={17} aria-hidden />
              </Link>
            </div>
          </section>
        </article>
      </main>
      <RodapeDoSite nome={marca.nome} idioma={a.idioma} />
    </div>
  );
}

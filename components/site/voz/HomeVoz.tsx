import Link from "next/link";

import { ORDEM_DOS_PLANOS, PLANOS, type PlanoId } from "@/lib/billing/planos";
import {
  TEXTOS_DA_HOME_VOZ,
  VOZ_POR_IDIOMA,
  type IdiomaDaHomeVoz,
} from "@/lib/marketing/home-voz";
import { precoLegivelNoMercado, type Mercado } from "@/lib/mercado/paises";

import { Hero3DMotionStage } from "./Hero3DMotionStage";
import { Motion3DCard } from "./Motion3DCard";
import { Odometer3DStrip } from "./Odometer3DStrip";

/**
 * A home do Atenza no layout e na paleta do Contractor AI Receptionist.
 *
 * Paleta (a mesma de `apps/web/src/app/globals.css` do Contractor):
 * papel #FAF8F5, grafite #14171C, superfície #1D222A, tinta #383F4B,
 * laranja #FF6A13, amarelo #FFC21A, verde #19A974.
 */
export function HomeVoz({
  idioma,
  mercado,
  marca,
}: {
  idioma: IdiomaDaHomeVoz;
  mercado: Mercado;
  marca: string;
}) {
  const t = TEXTOS_DA_HOME_VOZ[idioma];
  const voz = VOZ_POR_IDIOMA[idioma];
  const precoInicial = precoLegivelNoMercado("essencial", mercado);
  const destacado: PlanoId = "pro";

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#14171C]" lang={idioma}>
      {/* Faixa superior */}
      <div className="border-b-2 border-[#14171C] bg-[#14171C] text-[#FAF8F5]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-6 py-2 font-mono text-xs tracking-wider uppercase">
          <div className="flex flex-wrap items-center gap-2">
            <span>{t.faixa}</span>
            {[
              { href: "/", rotulo: "BR", ativo: idioma === "pt-BR" },
              { href: "/es", rotulo: "LATAM", ativo: idioma === "es" },
            ].map((r) => (
              <Link
                key={r.href}
                href={r.href}
                className={`px-1.5 py-0.5 transition-colors ${
                  r.ativo
                    ? "bg-[#FF6A13] font-bold text-[#14171C]"
                    : "text-[#A4ACB9] hover:text-[#FAF8F5]"
                }`}
              >
                {r.rotulo}
              </Link>
            ))}
          </div>
          <span className="hidden items-center gap-2 text-[#19A974] md:flex">
            <span className="inline-block h-2 w-2 bg-[#19A974]" />
            {t.faixaDireita}
          </span>
        </div>
      </div>

      {/* Cabeçalho */}
      <header className="sticky top-0 z-40 border-b-2 border-[#14171C] bg-[#FAF8F5]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link
            href={idioma === "es" ? "/es" : "/"}
            className="flex shrink-0 items-center gap-2.5 text-base font-extrabold tracking-tight whitespace-nowrap sm:text-lg"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-[#14171C] font-mono text-sm text-[#FF6A13]">
              AI
            </span>
            <span>{marca}</span>
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-semibold whitespace-nowrap lg:flex">
            {t.menu.map((l) => (
              <Link key={l.href} href={l.href} className="transition-colors hover:text-[#FF6A13]">
                {l.rotulo}
              </Link>
            ))}
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/login"
              className="flex h-10 items-center border-2 border-[#14171C] bg-[#FAF8F5] px-4 text-sm font-bold whitespace-nowrap transition-colors hover:bg-[#14171C] hover:text-[#FAF8F5]"
            >
              {t.entrar}
            </Link>
            <Link
              href="/signup"
              className="hidden h-10 items-center border-2 border-[#14171C] bg-[#FF6A13] px-4 text-sm font-bold whitespace-nowrap transition-transform hover:-translate-y-0.5 sm:flex"
            >
              {t.ctaCurto}
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Herói assimétrico + palco 3D */}
        <section className="border-b-2 border-[#14171C]">
          <div className="mx-auto grid max-w-7xl grid-cols-1 lg:grid-cols-12">
            <div className="border-b-2 border-[#14171C] px-6 py-14 lg:col-span-7 lg:border-r-2 lg:border-b-0 lg:px-10 lg:py-20">
              <p className="mb-5 inline-block border-2 border-[#14171C] bg-[#FFC21A] px-3 py-1 font-mono text-xs font-bold tracking-widest uppercase">
                {t.selo}
              </p>
              <h1 className="text-4xl leading-[1.03] font-black tracking-tight sm:text-6xl">
                {t.titulo}
              </h1>
              <p className="mt-6 max-w-2xl text-lg leading-relaxed text-[#383F4B]">
                {t.subtitulo(precoInicial)}
              </p>
              <div className="mt-8 flex flex-wrap gap-4">
                <Link
                  href="/signup"
                  className="border-2 border-[#14171C] bg-[#FF6A13] px-6 py-4 text-base font-extrabold shadow-[4px_4px_0px_#14171C] transition-transform hover:-translate-y-0.5"
                >
                  {t.ctaPrincipal}
                </Link>
                <Link
                  href="#planos"
                  className="border-2 border-[#14171C] bg-[#FAF8F5] px-6 py-4 text-base font-bold transition-colors hover:bg-[#14171C] hover:text-[#FAF8F5]"
                >
                  {t.ctaSecundario}
                </Link>
              </div>
              <p className="mt-3 max-w-xl text-xs text-[#525965]">{t.avisoDoTeste}</p>
              <ul className="mt-8 grid grid-cols-1 gap-2 border-t-2 border-[#14171C] pt-6 text-sm font-medium text-[#383F4B] sm:grid-cols-2">
                {t.garantias.map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <span className="inline-block h-2 w-2 bg-[#19A974]" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <Hero3DMotionStage
              ledger={t.palco.exemplos}
              badgeLabel={t.palco.badge}
              subLabel={t.palco.sub}
              pillTitle={t.palco.pilula}
              pillDetail={t.palco.pilulaDetalhe}
              safetyTitle={t.palco.segurancaTitulo}
              safetyCopy={t.palco.segurancaTexto}
            />
          </div>
        </section>

        <Odometer3DStrip items={t.metricas} locale={mercado.locale} />

        {/* Como funciona */}
        <section id="como-funciona" className="border-b-2 border-[#14171C] py-16">
          <div className="mx-auto max-w-7xl px-6">
            <h2 className="text-3xl font-black tracking-tight sm:text-4xl">{t.comoFuncionaTitulo}</h2>
            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
              {t.passos.map((item, idx) => (
                <Motion3DCard
                  key={item.step}
                  delayMs={idx * 90}
                  className="border-2 border-[#14171C] bg-white p-6 shadow-[5px_5px_0px_#14171C]"
                >
                  <div className="font-mono text-2xl font-black text-[#FF6A13]">{item.step}</div>
                  <h3 className="mt-3 text-xl font-extrabold">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#383F4B]">{item.body}</p>
                </Motion3DCard>
              ))}
            </div>
          </div>
        </section>

        {/* Planos */}
        <section id="planos" className="py-16">
          <div className="mx-auto max-w-7xl px-6">
            <h2 className="text-3xl font-black tracking-tight sm:text-4xl">{t.planosTitulo}</h2>
            <p className="mt-2 text-base text-[#383F4B]">{t.planosSubtitulo}</p>
            <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
              {ORDEM_DOS_PLANOS.map((id, idx) => {
                const plano = PLANOS[id];
                const destaque = id === destacado;
                const minutos = voz.planos[id].minutos.toLocaleString(mercado.locale);
                return (
                  <Motion3DCard
                    key={id}
                    delayMs={idx * 90}
                    accent={destaque ? "dark" : "orange"}
                    className={`flex flex-col justify-between border-2 border-[#14171C] p-6 ${
                      destaque
                        ? "bg-[#14171C] text-[#FAF8F5] shadow-[6px_6px_0px_#FF6A13]"
                        : "bg-white text-[#14171C]"
                    }`}
                  >
                    <div className="flex h-full flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between">
                          <h3 className="text-2xl font-black">{plano.nome}</h3>
                          {destaque && (
                            <span className="bg-[#FF6A13] px-2 py-0.5 font-mono text-xs font-bold text-[#14171C] uppercase">
                              {t.maisPopular}
                            </span>
                          )}
                        </div>
                        <div className="mt-6 flex items-baseline gap-1 tabular-nums">
                          <span className="text-4xl font-black">
                            {precoLegivelNoMercado(id, mercado)}
                          </span>
                          <span className="text-sm opacity-75">{t.porMes}</span>
                        </div>
                        <p className="mt-1 font-mono text-xs tracking-wider text-[#19A974] uppercase">
                          {t.minutosIncluidos(minutos, voz.minutoExtra)}
                        </p>
                        <ul className="mt-6 space-y-2 text-sm">
                          {[t.numerosIncluidos(voz.planos[id].numeros), ...t.destaques[id]].map((feat) => (
                            <li key={feat} className="flex items-start gap-2">
                              <span className="mt-1.5 inline-block h-1.5 w-1.5 shrink-0 bg-[#FF6A13]" />
                              <span>{feat}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <Link
                        href={`/signup?plano=${id}`}
                        className={`mt-8 block border-2 px-4 py-3 text-center text-sm font-extrabold transition-colors ${
                          destaque
                            ? "border-[#FF6A13] bg-[#FF6A13] text-[#14171C] hover:bg-[#FFC21A]"
                            : "border-[#14171C] bg-[#FAF8F5] text-[#14171C] hover:bg-[#14171C] hover:text-[#FAF8F5]"
                        }`}
                      >
                        {t.botaoDoPlano}
                      </Link>
                    </div>
                  </Motion3DCard>
                );
              })}
            </div>
            <p className="mt-6 max-w-3xl text-xs text-[#525965]">{t.notaDosPlanos}</p>
          </div>
        </section>
      </main>

      {/* Rodapé */}
      <footer className="border-t-2 border-[#14171C] bg-[#14171C] py-12 text-[#A4ACB9]">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-6 md:grid-cols-4">
          <div>
            <div className="font-extrabold text-[#FAF8F5]">{marca}</div>
            <p className="mt-2 text-xs leading-relaxed">{t.rodapeSobre}</p>
          </div>
          <div>
            <div className="font-mono text-xs font-bold text-[#FFC21A] uppercase">{t.rodapeProduto}</div>
            <ul className="mt-2 space-y-1.5 text-xs">
              {t.linksProduto.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="hover:text-[#FAF8F5]">
                    {l.rotulo}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <div className="font-mono text-xs font-bold text-[#FFC21A] uppercase">{t.rodapeRegioes}</div>
            <ul className="mt-2 space-y-1.5 text-xs">
              {t.regioes.map((r) => (
                <li key={r.href}>
                  <Link href={r.href} className="hover:text-[#FAF8F5]">
                    {r.rotulo}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <div className="font-mono text-xs font-bold text-[#FFC21A] uppercase">{t.rodapeLegal}</div>
            <ul className="mt-2 space-y-1.5 text-xs">
              {t.linksLegais.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="hover:text-[#FAF8F5]">
                    {l.rotulo}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="mx-auto mt-10 max-w-7xl border-t border-[#2D3440] px-6 pt-6 font-mono text-[11px] text-[#7D8590]">
          © {new Date().getFullYear()} {marca}. {t.direitos}
        </div>
      </footer>
    </div>
  );
}

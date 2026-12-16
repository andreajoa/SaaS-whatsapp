import { SimuladorMensal } from "@/components/site/SimuladorMensal";
import { ID_DA_SECAO_DE_LIGACOES, PERGUNTA_DAS_LIGACOES, SecaoLigacoesIA } from "@/components/site/SecaoLigacoesIA";
import { contatoOficial } from "@/lib/marketing/contato";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Check, Minus } from "lucide-react";

import { CabecalhoDoSite } from "@/components/site/CabecalhoDoSite";
import { Medidor } from "@/components/site/Medidor";
import { RodapeDoSite } from "@/components/site/RodapeDoSite";
import homeStyles from "@/components/site/atenza-home.module.css";
import {
  DIAS_DE_TRIAL,
  instalacaoCobra,
  ORDEM_DOS_PLANOS,
  PLANOS,
  precoDoPlano,
  mercadoCobradoParaPlanos,
  type PlanoId,
} from "@/lib/billing/planos";
import { marcaDaSaida } from "@/lib/branding/saida";
import { env } from "@/lib/env";
import { ID_DA_SECAO_DE_PLANOS } from "@/lib/marketing/caminhos";
import { jsonLdSeguro, metadadosPublicos, schemaDoFaq } from "@/lib/marketing/seo";
import { schemaDoSoftware } from "@/lib/marketing/schema-do-produto";
import { precoLegivelNoMercado } from "@/lib/mercado/paises";
import { visitanteAtual } from "@/lib/mercado/visitante";
import styles from "./precos.module.css";

export const dynamic = "force-dynamic";

/**
 * A PÁGINA DE PREÇOS — onde a decisão acontece.
 *
 * A home vende o benefício; aqui ficam o preço, a comparação, como funciona a
 * assinatura, quanto custa a IA e as dúvidas de quem está para assinar. A
 * tabela mantém `id="planos"`: é por ele que o medidor registra "chegou ao
 * preço", e o resgate de checkout abandonado depende desse registro.
 */
export async function generateMetadata() {
  const marca = await marcaDaSaida(null);
  return metadadosPublicos({
    nome: marca.nome,
    titulo: "Preços e planos: atendimento WhatsApp com IA e CRM",
    descricao:
      "Planos a partir de R$ 97/mês para atender e vender pelo WhatsApp com vários atendentes, agentes de IA e CRM. 7 dias sem cobrança e cancelamento em um clique.",
    caminho: "/precos",
    base: env.NEXT_PUBLIC_APP_URL,
  });
}

/** Linhas da comparação: só o que cada plano entrega de fato (os destaques do catálogo). */
const COMPARACAO: { recurso: string; planos: Record<PlanoId, string | boolean> }[] = [
  {
    recurso: "Números de WhatsApp",
    planos: { essencial: "1", pro: "Até 3", ilimitado: "Sem limite" },
  },
  {
    recurso: "Pessoas na equipe",
    planos: { essencial: "Até 3", pro: "Até 10", ilimitado: "Sem limite" },
  },
  {
    recurso: "Caixa de entrada compartilhada",
    planos: { essencial: true, pro: true, ilimitado: true },
  },
  {
    recurso: "Agente de IA com a sua base de conhecimento",
    planos: { essencial: true, pro: true, ilimitado: true },
  },
  {
    recurso: "CRM, funil de vendas e histórico",
    planos: { essencial: true, pro: true, ilimitado: true },
  },
  { recurso: "Agendamento com Google Agenda", planos: { essencial: true, pro: true, ilimitado: true } },
  { recurso: "Ferramentas da LGPD", planos: { essencial: true, pro: true, ilimitado: true } },
  {
    recurso: "Follow-up automático e campanhas",
    planos: { essencial: false, pro: true, ilimitado: true },
  },
  {
    recurso: "Relatórios e metas de atendimento",
    planos: { essencial: false, pro: true, ilimitado: true },
  },
  { recurso: "API e webhooks", planos: { essencial: false, pro: false, ilimitado: true } },
  { recurso: "Suporte prioritário", planos: { essencial: false, pro: false, ilimitado: true } },
];

const PASSOS = [
  { titulo: "Crie a sua conta", texto: "Pelo site, em poucos minutos, sem falar com ninguém." },
  {
    titulo: "Escolha o plano",
    texto: `Cadastre o cartão no checkout seguro da Stripe. A assinatura não é cobrada nos primeiros ${DIAS_DE_TRIAL} dias.`,
  },
  {
    titulo: "Conecte e configure",
    texto:
      "Ligue o WhatsApp da empresa pela API oficial e cadastre as informações que a IA vai usar.",
  },
  {
    titulo: "Use e decida",
    texto: "Depois dos 7 dias a assinatura começa sozinha. Quer parar? Cancele em um clique.",
  },
];

const FAQ = [
  {
    question: "Preciso de cartão para testar?",
    answer: `Sim. Depois de criar a conta, escolha o plano e cadastre o cartão na Stripe para iniciar o teste. Cancele antes do fim dos ${DIAS_DE_TRIAL} dias para evitar a cobrança da assinatura.`,
  },
  {
    question: "O custo da inteligência artificial está incluído?",
    answer:
      "A IA usa a chave do provedor que você escolher (como OpenAI, Anthropic, Google ou OpenRouter). Você paga o uso direto ao provedor, sem taxa nossa por cima, e acompanha o consumo no painel.",
  },
  {
    question: "Existe cobrança por mensagem?",
    answer:
      "Cobramos só a assinatura. Pela API oficial do WhatsApp, a Meta pode cobrar por algumas mensagens (como as de campanha), direto na sua conta do WhatsApp Business.",
  },
  PERGUNTA_DAS_LIGACOES,
  {
    question: "Posso trocar de plano ou cancelar?",
    answer:
      "Sim, a qualquer momento, pela própria tela de assinatura. O cancelamento é em um clique, sem falar com ninguém.",
  },
  {
    question: "Meu número de WhatsApp muda?",
    answer:
      "Não. Você conecta o número da empresa à API oficial e continua atendendo pelo mesmo número.",
  },
  {
    question: "Quantas pessoas podem atender?",
    answer: "Até 3 no Essencial, até 10 no Pro e sem limite no Ilimitado, todas no mesmo número.",
  },
];

export default async function PaginaDePrecos() {
  if (!instalacaoCobra()) notFound();
  const [marca, visitante] = await Promise.all([marcaDaSaida(null), visitanteAtual()]);
  const vendidos: PlanoId[] = ORDEM_DOS_PLANOS.filter((p) => precoDoPlano(p, visitante.mercado.moeda) !== null);
  const mercado = mercadoCobradoParaPlanos(visitante.mercado, vendidos);
  const condicoes =
    "Cartão necessário. Renovação automática após a avaliação. Cancele quando quiser.";

  return (
    <div className={styles.pagina}>
      <Medidor idioma="pt-BR" moeda={mercado.moeda} dispositivo={visitante.dispositivo} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdSeguro({
            "@context": "https://schema.org",
            "@graph": [
              schemaDoSoftware(marca.nome, env.NEXT_PUBLIC_APP_URL),
              schemaDoFaq(env.NEXT_PUBLIC_APP_URL, "/precos", FAQ),
            ],
          }),
        }}
      />
      <CabecalhoDoSite nome={marca.nome} />
      <main id="conteudo">
        <section className={styles.topo}>
          <p className={styles.sobretitulo}>Preços e planos</p>
          <h1>Quantas pessoas atendem no seu WhatsApp?</h1>
          <p className={styles.intro}>
            Para um número e até três pessoas, comece pelo Essencial. Todos os planos incluem IA, agenda e histórico das conversas. Teste por {DIAS_DE_TRIAL} dias com cartão. Renovação automática se não cancelar. O uso de IA é pago à parte ao provedor escolhido.
          </p>
          <p className={styles.intro}>
            Sua empresa também recebe ligações? A IA atende o telefone 24 horas, marca horário na sua agenda e cada ligação fica gravada no painel.{" "}
            <a href={`#${ID_DA_SECAO_DE_LIGACOES}`} data-medir="precos-ligacoes">
              Veja os planos de ligações
            </a>
            .
          </p>
        </section>

        <section
          id={ID_DA_SECAO_DE_PLANOS}
          className={homeStyles.pricingSection}
          aria-label="Planos"
        >
          <div className={homeStyles.container}>
            <div className={homeStyles.plans}>
              {vendidos.map((id) => {
                const plano = PLANOS[id];
                const destaque = id === "pro";
                return (
                  <article
                    key={id}
                    className={`${homeStyles.plan} ${destaque ? homeStyles.featuredPlan : ""}`}
                  >
                    <div className={homeStyles.planHeading}>
                      <h2 className={styles.nomeDoPlano}>{plano.nome}</h2>
                      {destaque && <span>Recomendado</span>}
                    </div>
                    <p className={homeStyles.price}>
                      {precoLegivelNoMercado(id, mercado)}
                      <small>/mês</small>
                    </p>
                    <ul>
                      <li><Check size={17} aria-hidden />Agendamento com Google Agenda</li>
                      {plano.destaques.map((d) => (
                        <li key={d}>
                          <Check size={17} aria-hidden />
                          {d}
                        </li>
                      ))}
                    </ul>
                    <Link
                      href={`/signup?plano=${id}`}
                      data-medir={`plano-${id}`}
                      className={destaque ? homeStyles.buttonLight : homeStyles.buttonOutline}
                    >
                      Testar o {plano.nome}
                      <ArrowRight size={17} aria-hidden />
                    </Link>
                    <p className={homeStyles.planTerms}>{condicoes}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <SecaoLigacoesIA cadastro="/signup" whatsappDeVendas={contatoOficial(env.NEXT_PUBLIC_APP_URL)?.whatsapp} />

        <SimuladorMensal mercado={mercado} planos={vendidos} dias={DIAS_DE_TRIAL} whatsapp={contatoOficial(env.NEXT_PUBLIC_APP_URL)?.whatsapp} />

        <section className={styles.bloco} aria-labelledby="comparar">
          <h2 id="comparar">Compare os planos</h2>
          <div className={styles.tabelaRolagem}>
            <table className={styles.tabela}>
              <thead>
                <tr>
                  <th scope="col">Recurso</th>
                  {vendidos.map((id) => (
                    <th key={id} scope="col">
                      {PLANOS[id].nome}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {COMPARACAO.map((linha) => (
                  <tr key={linha.recurso}>
                    <th scope="row">{linha.recurso}</th>
                    {vendidos.map((id) => {
                      const v = linha.planos[id];
                      return (
                        <td key={id}>
                          {v === true ? (
                            <Check size={18} aria-label="Incluído" className={styles.sim} />
                          ) : v === false ? (
                            <Minus size={18} aria-label="Não incluído" className={styles.nao} />
                          ) : (
                            v
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className={styles.bloco} aria-labelledby="como-funciona-assinatura">
          <h2 id="como-funciona-assinatura">Como funciona a assinatura</h2>
          <ol className={styles.passos}>
            {PASSOS.map((p, i) => (
              <li key={p.titulo}>
                <span className={styles.numero}>{i + 1}</span>
                <strong>{p.titulo}</strong>
                <p>{p.texto}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className={styles.bloco} aria-labelledby="custo-ia">
          <div className={styles.destaque}>
            <h2 id="custo-ia">E o custo da inteligência artificial?</h2>
            <p>
              A inteligência artificial usa a chave do provedor que você escolher. Você paga o uso
              direto a ele, sem nenhuma taxa nossa por cima, e vê o consumo no painel. Assim o preço
              do plano não sobe com o volume de conversas, e quem atende muito sabe exatamente
              quanto gasta.
            </p>
          </div>
        </section>

        <section className={styles.bloco} aria-labelledby="duvidas">
          <h2 id="duvidas">Dúvidas antes de assinar</h2>
          <div className={styles.faq}>
            {FAQ.map((p) => (
              <details key={p.question}>
                <summary>{p.question}</summary>
                <p>{p.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className={styles.chamada}>
          <h2>Comece hoje. Os primeiros {DIAS_DE_TRIAL} dias são por nossa conta.</h2>
          <div className={styles.acoes}>
            <Link href="/signup" className={styles.primario}>
              Criar conta
              <ArrowRight size={18} aria-hidden />
            </Link>
            <Link href="/demonstracao" className={styles.secundario}>
              Ver a demonstração
            </Link>
          </div>
        </section>
      </main>
      <RodapeDoSite nome={marca.nome} />
    </div>
  );
}

/**
 * Página de vendas — "a IA também atende o telefone da sua empresa".
 *
 * Até 16/12/2026 o site só falava do WhatsApp: quem precisava parar de perder
 * ligação não sabia que o Atenza resolve isso. A seção abre pela dor (o
 * telefone que toca na reunião, fora do horário, o custo de uma recepcionista)
 * e fecha com os planos.
 *
 * Os preços vêm de `PLANOS_DE_LIGACAO` — a mesma fonte da tela de contratação e
 * das chaves da Stripe. Escrever "R$ 247" à mão aqui é como os números do site
 * e do app deixam de bater.
 *
 * Só promete o que o produto faz hoje (conferido numa ligação real em
 * 16/12/2026): a ligação fica GRAVADA (áudio na ficha do cliente) e em texto
 * (resumo + conversa completa); a IA avisa no começo que grava; tira dúvidas,
 * anota o pedido e MARCA HORÁRIO na agenda do Atenza quando a empresa publicou
 * os horários dela. Não fecha venda nem cobra pelo telefone.
 *
 * Só em português do Brasil: o número da linha é brasileiro, no nome do cliente.
 */
import Link from "next/link";
import { ArrowRight, Check, Clock, FileText, PhoneCall, PhoneMissed, Users } from "lucide-react";

import {
  MINUTO_EXTRA_CENTAVOS,
  ORDEM_DOS_PLANOS_DE_LIGACAO,
  PLANOS_DE_LIGACAO,
} from "@/lib/ligacoes-ia/modos";

import styles from "./ligacoes-ia.module.css";

export const ID_DA_SECAO_DE_LIGACOES = "ligacoes";

/** O link do topo da home que leva a esta seção (só na versão brasileira). */
export const CHAMADA_DO_TOPO = "a IA também atende o telefone da sua empresa →";

const reais = (centavos: number): string =>
  `R$ ${(centavos / 100).toLocaleString("pt-BR", {
    minimumFractionDigits: centavos % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;

/** A pergunta das ligações no FAQ (e no JSON-LD) da home e de /precos. */
export const PERGUNTA_DAS_LIGACOES = {
  question: "A IA também atende as ligações da minha empresa?",
  answer: `Sim. Você ativa as Ligações com IA dentro do Atenza: escolhe um número com o DDD da sua cidade, envia os documentos e desvia o telefone da empresa para ele. A IA atende 24 horas, tira as dúvidas, anota o que a pessoa precisa e marca horário na sua agenda do Atenza. Cada ligação fica gravada no painel: você ouve o áudio e lê o resumo e a conversa completa. Se você quiser, o resumo também chega no seu WhatsApp. As ligações são um adicional ao seu plano do Atenza. Os planos começam em ${reais(PLANOS_DE_LIGACAO.starter.precoMesCentavos)} por mês, com ${PLANOS_DE_LIGACAO.starter.ligacoes} ligações de até 5 minutos.`,
} as const;

const DORES = [
  {
    Icone: Users,
    titulo: "Você está numa reunião e o telefone toca.",
    texto:
      "Não precisa escolher entre os dois. A IA atende, conversa com o cliente, anota tudo e, se ele quiser, já marca o horário na sua agenda. Quando a reunião acabar, você ouve a ligação ou lê o resumo e retorna para fechar.",
  },
  {
    Icone: PhoneMissed,
    titulo: "Ligou, ninguém atendeu, o cliente ligou para o concorrente.",
    texto:
      "Cada ligação perdida pode ser um negócio perdido. Com a IA, as ligações são atendidas também de noite, no fim de semana e no feriado.",
  },
  {
    Icone: Clock,
    titulo: "Recepcionista custa caro e só atende no horário dela.",
    texto: `Uma recepcionista custa mais de um salário mínimo por mês, fora os encargos. O plano Starter de ligações custa ${reais(PLANOS_DE_LIGACAO.starter.precoMesCentavos)} por mês e atende 24 horas.`,
  },
] as const;

const O_QUE_FAZ = [
  "Atende com o nome da sua empresa e conversa como uma recepcionista.",
  "Tira as dúvidas com o que você ensinou: o seu site e os seus materiais.",
  "Não inventa preço nem prazo: se não souber, anota e avisa que a equipe retorna.",
  "Anota o nome, o telefone e o que a pessoa precisa.",
  "Marca horário na sua agenda do Atenza: oferece os horários livres e confirma com a pessoa. Para isso, publique seus horários de atendimento no Atenza.",
  "Toda ligação fica gravada no painel: você ouve o áudio, lê o resumo e a conversa completa quando quiser. A IA avisa no começo da ligação que ela é gravada.",
  "Se você quiser, manda o resumo de cada ligação no seu WhatsApp.",
  "A mesma IA continua atendendo o WhatsApp da empresa.",
] as const;

const PASSOS = [
  "Escolha um número com o DDD da sua cidade e envie os documentos da empresa (ou os seus, se for pessoa física). A operadora aprova em 1 a 3 dias úteis.",
  "Desvie o telefone da empresa para esse número com um código que mostramos na tela. Seus clientes continuam ligando para o número de sempre.",
  "Escolha se a IA atende tudo ou só quando você não atende em 15 ou 20 segundos. Pronto: sua empresa para de perder ligação.",
] as const;

export function SecaoLigacoesIA({
  cadastro,
  whatsappDeVendas,
}: {
  /** Link de criar conta (a linha de telefone se contrata dentro do app). */
  cadastro: string;
  /** WhatsApp de vendas do Atenza, quando a página é do domínio oficial. */
  whatsappDeVendas?: string | null;
}) {
  return (
    <section id={ID_DA_SECAO_DE_LIGACOES} className={styles.secao} aria-labelledby="ligacoes-titulo">
      <div className={styles.container}>
        <div className={styles.topo}>
          <p className={styles.selo}>
            <PhoneCall size={16} aria-hidden /> Novo: a IA atende o telefone da sua empresa
          </p>
          <h2 id="ligacoes-titulo">Telefone tocando sem ninguém para atender é cliente indo embora.</h2>
          <p>
            A mesma IA que responde o seu WhatsApp agora atende as ligações da sua empresa, 24 horas por dia.
            Ela conversa com o cliente, tira as dúvidas, anota o que a pessoa precisa, marca horário na sua agenda e deixa a
            ligação gravada no painel. Você para de perder ligações e negócios.
          </p>
        </div>

        <h3 className={styles.subtitulo}>Você se reconhece?</h3>
        <div className={styles.dores}>
          {DORES.map(({ Icone, titulo, texto }) => (
            <article key={titulo} className={styles.dor}>
              <Icone size={26} aria-hidden />
              <h4>{titulo}</h4>
              <p>{texto}</p>
            </article>
          ))}
        </div>

        <div className={styles.meio}>
          <div className={styles.bloco}>
            <h3>O que a IA faz na ligação</h3>
            <ul className={styles.lista}>
              {O_QUE_FAZ.map((item) => (
                <li key={item}>
                  <Check size={18} aria-hidden />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className={styles.bloco}>
            <h3>Como começar</h3>
            <ol className={styles.passos}>
              {PASSOS.map((passo, i) => (
                <li key={passo}>
                  <span aria-hidden>{i + 1}</span>
                  <p>{passo}</p>
                </li>
              ))}
            </ol>
            <p className={styles.nota}>
              <FileText size={16} aria-hidden /> Chamadas feitas pelo aplicativo do WhatsApp continuam tocando no
              seu celular: a IA atende as ligações de telefone.
            </p>
          </div>
        </div>

        <h3 className={styles.subtitulo}>Planos de ligações</h3>
        <p className={styles.explica}>
          As ligações são um adicional para quem tem um plano do Atenza e entram na mesma fatura. O número já vem incluso e a IA da ligação está no
          preço. Cada plano é contado em minutos e mostrado em ligações de até 5 minutos.
        </p>
        <div className={styles.planos}>
          {ORDEM_DOS_PLANOS_DE_LIGACAO.map((id) => {
            const p = PLANOS_DE_LIGACAO[id];
            return (
              <article key={id} className={`${styles.plano} ${id === "starter" ? styles.destaque : ""}`}>
                <h4>{p.nome}</h4>
                <p className={styles.preco}>
                  {reais(p.precoMesCentavos)}
                  <small>/mês</small>
                </p>
                <p className={styles.ligacoes}>{p.ligacoes.toLocaleString("pt-BR")} ligações de até 5 min</p>
                <p className={styles.minutos}>{p.minutos.toLocaleString("pt-BR")} minutos por mês</p>
              </article>
            );
          })}
        </div>
        <ul className={styles.regras}>
          <li>Nenhuma ligação é cortada: uma ligação de 40 minutos conta como 8.</li>
          <li>
            Acabaram os minutos? A IA continua atendendo: suba de plano ou use saldo por Pix a{" "}
            {reais(MINUTO_EXTRA_CENTAVOS)} o minuto.
          </li>
          <li>Você acompanha no painel quantas ligações já usou no mês.</li>
        </ul>

        <div className={styles.acoes}>
          <Link href={cadastro} data-medir="ligacoes-cadastro" className={styles.botao}>
            Criar minha conta
            <ArrowRight size={17} aria-hidden />
          </Link>
          {whatsappDeVendas && (
            <a href={whatsappDeVendas} data-medir="ligacoes-whatsapp" className={styles.botaoContorno}>
              Tirar dúvidas no WhatsApp
            </a>
          )}
        </div>
        <p className={styles.rodape}>
          Depois de criar a conta, ative em Configurações › Ligações com IA. O preço aparece de novo antes de você
          enviar qualquer documento.
        </p>
      </div>
    </section>
  );
}

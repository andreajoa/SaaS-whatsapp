import { SimuladorMensal } from "@/components/site/SimuladorMensal";
import { RodapeDoSite } from "@/components/site/RodapeDoSite";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Bot,
  Check,
  History,
  LockKeyhole,
  Play,
  QrCode,
  ShieldCheck,
  SquareKanban,
  Users,
} from "lucide-react";

import { LogotipoDoProduto, SimboloDaMarca } from "@/components/branding/MarcaDoProduto";
import { CapturaDeLead } from "@/components/site/CapturaDeLead";
import { ConviteDeLead } from "@/components/site/ConviteDeLead";
import {
  HeroCelularAtenza,
  type TextosHeroCelular,
} from "@/components/site/HeroCelularAtenza";
import { IntegracoesDaHome } from "@/components/site/IntegracoesDaHome";
import { Medidor } from "@/components/site/Medidor";
import { MegaMenu } from "@/components/site/MegaMenu";
import { PaisesDisponiveis } from "@/components/site/PaisesDisponiveis";
import {
  ProdutoDemonstracao,
  type CenarioDaDemonstracao,
  type TextosDoProduto,
} from "@/components/site/ProdutoDemonstracao";
import {
  PublicosInterativosAtenza,
  type TextosPublicos,
} from "@/components/site/PublicosInterativosAtenza";
import {
  RecursosInterativosAtenza,
  type TextosRecursosInterativos,
} from "@/components/site/RecursosInterativosAtenza";
import {
  VideoDeContexto,
  VideoExplicativo,
  type TextosDoVideo,
} from "@/components/site/VideosDaHome";
import { ConversaEmCena } from "@/components/site/ConversaEmCena";
import { CHAMADA_DO_TOPO, ID_DA_SECAO_DE_LIGACOES, PERGUNTA_DAS_LIGACOES, SecaoLigacoesIA } from "@/components/site/SecaoLigacoesIA";
import { contatoOficial } from "@/lib/marketing/contato";
import styles from "@/components/site/atenza-home.module.css";
import { marcaEhADoProduto } from "@/lib/branding";
import { SIMBOLO_ATENZA, simboloDaMarca } from "@/lib/branding/desenho";
import { marcaDaSaida, type MarcaDeSaida } from "@/lib/branding/saida";
import {
  DIAS_DE_TRIAL,
  ORDEM_DOS_PLANOS,
  PLANOS,
  instalacaoCobra,
  precoDoPlano,
  mercadoCobradoParaPlanos,
  type PlanoId,
} from "@/lib/billing/planos";
import { ID_DA_SECAO_DE_PLANOS } from "@/lib/marketing/caminhos";
import { montarMenu } from "@/lib/marketing/menu";
import {
  identidadePublica,
  jsonLdSeguro,
  metadadosDaHome,
  schemaDoComoFunciona,
  schemaDoFaq,
  schemaDoVideo,
  LINKS_SEO,
  SELETOR_DE_IDIOMA,
} from "@/lib/marketing/seo";
import { env } from "@/lib/env";
import { schemaDoSoftware } from "@/lib/marketing/schema-do-produto";
import { precoLegivelNoMercado, type IdiomaDoSite } from "@/lib/mercado/paises";
import { textoDoSite } from "@/lib/mercado/textos";
import { exemplos } from "@/lib/marketing/conversas";
import { visitanteAtual } from "@/lib/mercado/visitante";
import { transcricaoDoVideo, videoDaApresentacao } from "@/lib/marketing/video";
import { createClient, SESSION_COOKIE_NAME } from "@/lib/supabase/server";

// O mesmo interruptor da cobrança preserva o clone self-host sem vitrine de assinatura.
export const dynamic = "force-dynamic";

const vitrineES = {
  provedor: "El uso de IA se paga al proveedor.",
  descricao: "La IA informa precios, recibe pedidos y reserva citas. Tu equipo retoma cada conversación con todo el historial.",
  agenda: "Reservas con Google Calendar",
};

const vitrineBR = {
  agenda: "Agendamento com Google Agenda",

  expediente: "Fim do expediente?",
  titulo: "Atenda pelo WhatsApp 24h.",
  descricao: "Mesmo com a loja fechada, a IA informa preços, recebe pedidos e marca horários. Quando sua equipe volta, a conversa e o próximo passo já estão no painel.",

  contato: "Tirar dúvidas pelo WhatsApp ↗",
  provedor: "O consumo de IA é pago ao provedor escolhido.",
  condicoes: `Cartão obrigatório para iniciar o teste. A assinatura é cobrada automaticamente após ${DIAS_DE_TRIAL} dias, salvo cancelamento. Consumo de IA à parte.`,
};

export async function generateMetadata({
  params,
}: { params?: Promise<{ idioma?: string }> } = {}): Promise<Metadata> {
  const marca = await marcaDaSaida(null);
  const escolhido = (await params)?.idioma;
  const idioma = escolhido === "en" || escolhido === "es" ? escolhido : "pt-BR";
  return metadadosDaHome(marca.nome, env.NEXT_PUBLIC_APP_URL, idioma);
}

export default async function HomePage({ params }: { params?: Promise<{ idioma?: string }> } = {}) {
  if (!instalacaoCobra()) redirect("/app");
  const cookieStore = await import("next/headers").then((mod) => mod.cookies());
  const temCookieDeSessao = cookieStore
    .getAll()
    .some((c) => c.name === SESSION_COOKIE_NAME || c.name.startsWith(`${SESSION_COOKIE_NAME}.`));
  if (temCookieDeSessao) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) redirect("/app");
  }

  const [origem, marca] = await Promise.all([visitanteAtual(), marcaDaSaida(null)]);
  const escolhido = (await params)?.idioma;

  const idioma: IdiomaDoSite = escolhido === "en" || escolhido === "es" ? escolhido : "pt-BR";
  const visitante = { ...origem, idioma };
  const t = (texto: string) => textoDoSite(texto, visitante.idioma);
  const apresentacao = videoDaApresentacao(idioma, visitante.pais);
  const vendidos: PlanoId[] = ORDEM_DOS_PLANOS.filter((p) => precoDoPlano(p, visitante.mercado.moeda) !== null);
  const mercado = mercadoCobradoParaPlanos(visitante.mercado, vendidos);
  const br = idioma === "pt-BR";
  const contato = contatoOficial(env.NEXT_PUBLIC_APP_URL, idioma);
  const cadastro = br ? "/signup" : "/signup?lang=es";
  const menu = montarMenu(t, vendidos.length > 0);
  const textosDaCaptura = {
    rotulo: t("Seu e-mail"),
    exemplo: t("seu@email.com"),
    enviar: t("Quero receber"),
    enviando: t("Enviando..."),
    promessa: t("Sem spam. Um clique para sair, em qualquer e-mail."),
    sucesso: t("Pronto. Se houver novidade que valha o seu tempo, ela chega por e-mail."),
    erro: t("Não foi possível inscrever agora. Tente de novo em instantes."),
    consentimento: t(
      "Quero receber dicas, novidades e campanhas sazonais por e-mail, no máximo uma mensagem comercial por dia. Posso cancelar a qualquer momento.",
    ),
  };

  const produto: TextosDoProduto = {
    demonstracao: t("Demonstração"),
    titulo: t("Explore o produto"),
    conversas: t("Conversas"),
    agentes: t("Agentes de IA"),
    funil: t("Funil de vendas"),
    fila: t("Fila"),
    minhas: t("Minhas"),
    todas: t("Todas"),
    contato: t("Dados do contato"),
    historico: t("Histórico compartilhado"),
    equipe: t("Sua equipe"),
    escrever: t("Escreva uma mensagem..."),
    nota: t("Demonstração interativa com dados fictícios. Nenhuma mensagem é enviada."),
    atribuida: t("Conversa atribuída à equipe"),
    conhecimento: t("O conhecimento é da sua empresa."),
    documentos: t("Organize os materiais que orientam o agente."),
    limites: t("Limites definidos por você"),
    limiteTexto: t("Configure instruções, base de conhecimento e quando pedir ajuda ao time."),
    transferencia: t("Uma pessoa assume com contexto"),
    transferenciaTexto: t("O histórico acompanha a conversa quando ela passa da IA para a equipe."),
    oportunidade: t("A conversa tem um próximo passo."),
    etapa1: t("Novo contato"),
    etapa2: t("Em atendimento"),
    etapa3: t("Proposta"),
    etapa4: t("Concluído"),
    proximo: t("Próximo passo"),
    mover: t("Mover para"),
    demonstracaoTexto: t("Experimente mudar a etapa deste contato no exemplo acima."),
  };

  const demo = exemplos[br ? "pt" : "es"];
  const [perfil, pergunta, resposta, segunda, proximoTexto, guia, albuns, fotos, passaporte, impressao, download] = demo.painel;
  const cenarioEstudio: CenarioDaDemonstracao = {
    nome: "Beatriz", perfil, pergunta, resposta, segunda, proximoTexto,
    documentos: [guia, albuns, fotos],
    outros: [
      { nome: "Juliana", ultima: passaporte },
      { nome: "Fernanda", ultima: impressao },
      { nome: "Bruno", ultima: download },
    ],
  };

  const textosHeroCelular: TextosHeroCelular = {
    ariaCelular: t("Prévia ilustrativa com dados fictícios"),
    ariaPontos: t("Explore o produto"),
    entradaPlaceholder: t("Escreva uma mensagem..."),
    agora: t("Agora"),
    seloAoVivoTitulo: t("IA no WhatsApp 24h"),
    seloAoVivoSubtitulo: t("Resposta imediata"),
    previewUmRotulo: t("Funil de vendas"),
    previewUmTitulo: t("O próximo passo fica à vista"),
    previewDoisRotulo: t("Agentes de IA"),
    previewDoisTitulo: t("O conhecimento é da sua empresa."),
    slides: demo.abertura.map(([contato, titulo, inicio, retorno, pedido, fim]) => ({
      contato, titulo, status: titulo,
      bolhas: [
        { role: "in", text: inicio },
        { role: "out", text: retorno },
        { role: "in", text: pedido },
        { role: "out", text: fim },
      ],
    })),
  };

  const textosRecursosInterativos: TextosRecursosInterativos = {
    titulo: t("Principais recursos no WhatsApp"),
    subtitulo: t("Da primeira mensagem ao próximo passo da venda."),
    ariaLista: t("Funcionalidades"),
    ariaCelular: t("Prévia ilustrativa com dados fictícios"),
    cabecalhoCelular: t("Demonstração"),
    ctaRotulo: t("Conhecer os planos"),
    ctaHref: vendidos.length ? "/precos" : "#como-funciona",
    itens: [
      {
        rotulo: t("Agentes de IA"),
        titulo: t("O conhecimento é da sua empresa."),
        descricao: t("Configure instruções, base de conhecimento e quando pedir ajuda ao time."),
        mensagens: demo.recursos[0],
      },
      {
        rotulo: t("Multiatendimento"),
        titulo: t("Um histórico para o time inteiro"),
        descricao: t("O histórico acompanha a conversa quando ela passa da IA para a equipe."),
        mensagens: demo.recursos[1],
      },
      {
        rotulo: t("CRM e funil de vendas"),
        titulo: t("A conversa tem um próximo passo."),
        descricao: t("Organize os contatos e acompanhe as oportunidades."),
        mensagens: demo.recursos[2],
      },
      {
        rotulo: t("Agenda"),
        titulo: t("Agendamento com Google Agenda e Meet."),
        descricao: t("Organize o primeiro contato e encaminhe dúvidas para a equipe responsável."),
        mensagens: demo.recursos[3],
      },
      {
        rotulo: t("Follow-up automático"),
        titulo: t("A dúvida chega. A conversa continua."),
        descricao: t("Qualifique os contatos e mantenha o próximo passo visível para o time."),
        mensagens: demo.recursos[4],
      },
      {
        rotulo: t("API, webhooks e MCP"),
        titulo: t("Conecte qualquer sistema."),
        descricao: t("Lojas, APIs e webhooks para trazer mais contexto ao atendimento."),
        mensagens: demo.recursos[5],
      },
    ],
  };

  const video: TextosDoVideo = {
    titulo: t("Veja como funciona"),
    descricao: t(
      "Um passeio pelo atendimento, pela IA e pelo funil. Vídeo com áudio e legendas em português.",
    ),
    fechar: t("Fechar vídeo"),
    legendas: t("Português"),
    transcricao: t("Ler a explicação"),
    indisponivel: t("O vídeo não carregou. Você pode ler a explicação abaixo."),
    paragrafo1: t(
      "Onze e quarenta e sete da noite. Um cliente pergunta o preço. Quem responde? Com a Atenza, o seu WhatsApp atende e vende vinte e quatro horas por dia.",
    ),
    paragrafo2: t(
      "O agente de inteligência artificial responde na hora, com as informações do seu negócio: preço, estoque, horário, entrega. Quando a conversa pede uma pessoa, ela passa para a sua equipe, com todo o histórico. Ninguém pergunta tudo de novo.",
    ),
    paragrafo3: t(
      "Cada conversa vira uma oportunidade no funil. E o follow-up automático volta a falar com quem parou de responder. Precisa marcar horário? A Atenza agenda pela própria conversa, direto na sua agenda do Google.",
    ),
    paragrafo4: t(
      "Vários atendentes no mesmo número, a API oficial do WhatsApp e os seus dados protegidos pela LGPD. Atenza: WhatsApp que atende e vende 24h. Teste sete dias sem cobrança.",
    ),
  };
  if (br) {
    video.paragrafo1 = video.paragrafo1.replace("Onze e quarenta e sete da noite.", "[Notificação às 23h47]");
  }
  const transcricaoLocal = transcricaoDoVideo(apresentacao);
  if (transcricaoLocal) {
    video.descricao = t("Um passeio pelo atendimento, pela IA e pelo funil, em menos de 1 minuto.");
    [video.paragrafo1, video.paragrafo2, video.paragrafo3, video.paragrafo4] = transcricaoLocal;
  }

  const trial = `${DIAS_DE_TRIAL} ${t("dias sem cobrança")}`;
  const condicoes = t(
    "Cartão necessário. Renovação automática após a avaliação. Cancele quando quiser.",
  );

  const textosPublicos: TextosPublicos = {
    eyebrow: t("Para quem é a plataforma"),
    titulo: t("No ritmo do seu negócio."),
    subtitulo: t("Veja onde a plataforma entra na sua rotina."),
    ariaAbas: t("Segmentos"),
    respostaAutomatica: t("Resposta imediata"),
    proximoPasso: t("Próximo passo"),
    comoUsar: t("Explore o produto"),
    nota: t(
      "Exemplos de uso. A configuração deve respeitar os processos e as responsabilidades da sua empresa.",
    ),
    estatisticas: [
      { valor: "24/7", rotulo: t("Agentes de IA") },
      { valor: "1", rotulo: t("WhatsApp oficial") },
      { valor: `${DIAS_DE_TRIAL}d`, rotulo: t("dias sem cobrança") },
    ],
    itens: [
      {
        arquivo: "segmento-comercio.webp",
        alt: t("Empreendedora organizando pedidos de uma loja"),
        nome: t("Comércio e e-commerce"),
        resumo: t("Produtos e serviços"),
        titulo: t("A dúvida chega. A conversa continua."),
        texto: t("Reúna perguntas sobre produtos, pedidos e entregas com o contexto da sua loja."),
        gatilho: demo.segmentos[0][0],
        passo1: t("Cliente da loja"),
        resposta: demo.segmentos[0][1],
        passo3: demo.segmentos[0][2],
        categorias: `${t("Produtos e serviços")} · ${t("Prazos e entregas")} · ${t("Trocas e devoluções")}`,
        beneficios: [
          { titulo: t("Agentes de IA"), texto: t("O conhecimento é da sua empresa.") },
          { titulo: t("Multiatendimento"), texto: t("Um histórico para o time inteiro") },
          { titulo: t("Funil de vendas"), texto: t("O próximo passo fica à vista") },
          { titulo: t("API, webhooks e MCP"), texto: t("Conecte qualquer sistema.") },
        ],
      },
      {
        arquivo: "segmento-clinica.webp",
        alt: t("Profissional de recepção em uma clínica"),
        nome: t("Clínicas e saúde"),
        resumo: t("Agenda"),
        titulo: t("Mais atenção a quem precisa agendar."),
        texto: t("Organize o primeiro contato e encaminhe dúvidas para a equipe responsável."),
        gatilho: demo.segmentos[1][0],
        passo1: t("Paciente da clínica"),
        resposta: demo.segmentos[1][1],
        passo3: demo.segmentos[1][2],
        categorias: `${t("Tratamentos e valores")} · ${t("Convênios aceitos")} · ${t("Preparo e horários")}`,
        beneficios: [
          { titulo: t("Agenda"), texto: t("Agendamento com Google Agenda e Meet.") },
          { titulo: t("Limites definidos por você"), texto: t("Uma pessoa assume com contexto") },
          { titulo: t("Follow-up automático"), texto: t("A conversa tem um próximo passo.") },
          { titulo: t("Histórico compartilhado"), texto: t("Todos acompanham o que já foi conversado.") },
        ],
      },
      {
        arquivo: "segmento-educacao.webp",
        alt: t("Profissional de educação acompanhando informações no computador"),
        nome: t("Educação"),
        resumo: t("Do interessado à matrícula."),
        titulo: t("Do interesse à próxima conversa."),
        texto: t("Centralize dúvidas sobre cursos e acompanhe os interessados pelo funil."),
        gatilho: demo.segmentos[2][0],
        passo1: t("Novo contato"),
        resposta: demo.segmentos[2][1],
        passo3: demo.segmentos[2][2],
        categorias: `${t("Conversas")} · ${t("Agentes de IA")} · ${t("Funil de vendas")}`,
        beneficios: [
          { titulo: t("Campanhas"), texto: t("Avisos e promoções para listas segmentadas.") },
          { titulo: t("CRM e funil de vendas"), texto: t("Cada negociação no seu lugar.") },
          { titulo: t("Acesso por pessoa"), texto: t("O time assume quando o atendimento pede.") },
          { titulo: t("Dados protegidos"), texto: t("Direitos do titular dentro do sistema.") },
        ],
      },
      {
        arquivo: "segmento-servicos.webp",
        alt: t("Profissional de serviços conversando com um cliente"),
        nome: t("Serviços e B2B"),
        resumo: t("CRM e funil de vendas"),
        titulo: t("O contexto acompanha cada proposta."),
        texto: t("Qualifique os contatos e mantenha o próximo passo visível para o time."),
        gatilho: demo.segmentos[3][0],
        passo1: t("Em atendimento"),
        resposta: demo.segmentos[3][1],
        passo3: demo.segmentos[3][2],
        categorias: `${t("Multiatendimento")} · ${t("CRM e funil de vendas")} · ${t("Follow-up automático")}`,
        beneficios: [
          { titulo: t("IA e pessoas, na mesma conversa"), texto: t("Uma pessoa assume com contexto") },
          { titulo: t("Funil de vendas"), texto: t("O próximo passo fica à vista") },
          { titulo: t("API, webhooks e MCP"), texto: t("Conecte qualquer sistema.") },
          { titulo: t("Acesso por pessoa"), texto: t("Cada integrante entra com o próprio acesso e as permissões definidas pela empresa.") },
        ],
      },
    ],
  };


  const faqHome = [
    {
      question: br ? "Qual plano permite marcar horários pelo WhatsApp?" : "¿Qué plan permite reservar citas por WhatsApp?",
      answer: br
        ? "O Essencial inclui agendamento para um número de WhatsApp e até três pessoas. Conecte o Google Agenda, defina os horários disponíveis e teste uma reserva."
        : "El plan Esencial incluye reservas para un número de WhatsApp y hasta tres personas. Conecta Google Calendar, define tu disponibilidad y prueba una reserva.",
    },
    {
      question: br ? "Quanto vou pagar além da mensalidade?" : "¿Qué se paga además del plan mensual?",
      answer: br
        ? "O consumo de IA é pago ao provedor escolhido. A Meta pode cobrar por algumas mensagens, como campanhas. Use o simulador com seus valores para calcular o total."
        : "Pagas el uso de IA al proveedor que elijas. Meta puede cobrar algunos mensajes, como los de campañas. Usa el simulador con tus valores para calcular el total.",
    },
    ...(br ? [PERGUNTA_DAS_LIGACOES] : []),
    {
      question: t("Preciso trocar de número?"),
      answer: br
        ? "Você pode manter o número da empresa. Antes de conectar, confira os requisitos da API oficial do WhatsApp com a nossa equipe."
        : "Puedes mantener tu número. Antes de conectarlo, consulta con el equipo los requisitos de la API oficial de WhatsApp.",
    },
    {
      question: t("A IA responde sozinha o tempo todo?"),
      answer: t(
        "Só até onde você deixar. Ela responde o que está na base de conhecimento e entrega a conversa a uma pessoa do time quando o assunto sai dali.",
      ),
    },
    {
      question: t("O time todo consegue usar?"),
      answer: t(
        "Sim. Cada pessoa entra com o próprio acesso e você decide o que cada uma pode ver e fazer.",
      ),
    },
    {
      question: t("E se eu quiser cancelar?"),
      answer: t(
        "O cancelamento é um clique na própria tela de cobrança, sem falar com ninguém. O acesso continua até o fim do período já pago.",
      ),
    },
    {
      question: t("Onde ficam os dados dos meus clientes?"),
      answer: t(
        "Os dados são separados por empresa, com controles de acesso. A plataforma oferece recursos de exportação e de atendimento a solicitações de privacidade.",
      ),
    },
    {
      question: t("O uso de IA tem alguma configuração adicional?"),
      answer: t(
        "Sim. O agente precisa de uma base de conhecimento, instruções e credenciais do provedor de IA configuradas na sua operação. O consumo do provedor pode ter custos próprios.",
      ),
    },
  ];
  const passosHome = [
    t("Conecte o seu WhatsApp"),
    t("Ensine o atendente"),
    t("Acompanhe pelo funil"),
  ];
  const caminhoHome = idioma === "pt-BR" ? "/" : `/${idioma}`;
  const { "@context": _videoCtx, ...videoNode } = schemaDoVideo(
    marca.nome,
    env.NEXT_PUBLIC_APP_URL,
  );
  void _videoCtx;

  return (
    <div className={styles.home} id="topo">
      <Medidor
        idioma={visitante.idioma}
        moeda={mercado.moeda}
        dispositivo={visitante.dispositivo}
      />
      <ConviteDeLead
        textos={{
          titulo: t("Antes de ir: quer ver como isto funciona na prática?"),
          corpo: t(
            "Deixe seu e-mail e receba, em poucas mensagens, o que um atendimento automático de verdade responde — e o que ele nunca deve responder sozinho.",
          ),
          fechar: t("Fechar"),
        }}
        captura={textosDaCaptura}
        idioma={visitante.idioma}
        moeda={mercado.moeda}
      />
      <a className={styles.skipLink} href="#conteudo">
        {t("Ir para o conteúdo")}
      </a>

      {/* Floating Pill Navbar (FlowNexa layout in Atenza palette) */}
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link href="/" aria-label={marca.nome} className={styles.brandLink}>
            <Marca marca={marca} />
          </Link>
          <MegaMenu menu={menu} />
          <div className={styles.headerActions}>
            <Link href="/login" className={styles.login}>
              {t("Entrar")}
            </Link>
            <Link href={cadastro} data-medir="cta-menu" className={styles.buttonSmall}>
              {t("Criar conta")}
              <ArrowRight size={16} aria-hidden />
            </Link>
          </div>
        </div>
      </header>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdSeguro({
            "@context": "https://schema.org",
            "@graph": [
              ...identidadePublica(marca.nome, env.NEXT_PUBLIC_APP_URL, marca.logoUrl),
              schemaDoSoftware(marca.nome, env.NEXT_PUBLIC_APP_URL, idioma, mercado),
              schemaDoFaq(env.NEXT_PUBLIC_APP_URL, caminhoHome, faqHome),
              schemaDoComoFunciona(
                env.NEXT_PUBLIC_APP_URL,
                caminhoHome,
                t("Conheça antes de decidir."),
                passosHome,
              ),
              br ? videoNode : {
                ...videoNode,
                name: video.titulo,
                description: video.descricao,
                inLanguage: apresentacao.lang,
                thumbnailUrl: new URL(apresentacao.poster, env.NEXT_PUBLIC_APP_URL).toString(),
                contentUrl: new URL(apresentacao.mp4, env.NEXT_PUBLIC_APP_URL).toString(),
                mainEntityOfPage: new URL(caminhoHome, env.NEXT_PUBLIC_APP_URL).toString(),
                duration: undefined,
              },
            ],
          }),
        }}
      />

      <main id="conteudo">
        {/* 1. FlowNexa 2-Column Hero with Animated iPhone */}
        <div className={styles.heroShell}>
          <section className={styles.hero}>
            <div className={styles.heroContent}>
              <div className={styles.heroMicro}>
                <span aria-hidden>✦</span> {t("WhatsApp oficial")}{" "}
                <small>{t("Agentes de IA")}</small>
              </div>
              <h1>
                <span className={styles.heroHighlight}>{br ? vitrineBR.expediente : "¿Ya cerraste?"}</span>
                <br />
                {br ? vitrineBR.titulo : "Atiende por WhatsApp las 24 h."}
              </h1>
              <p>{br ? vitrineBR.descricao : vitrineES.descricao}</p>
              <div className={styles.heroActions}>
                <Link href={cadastro} data-medir="cta-hero" className={styles.button}>
                  {br ? `Testar por ${DIAS_DE_TRIAL} dias` : `${t("Começar com")} ${trial}`}
                  <ArrowRight size={17} aria-hidden />
                </Link>
                <a href="#video-explicativo" data-medir="hero-video" className={styles.buttonOutline}>
                  <Play size={16} aria-hidden />
                  {t("Ver em ação")}
                </a>
              </div>
              <div className={styles.offer}>
                {vendidos.length > 0 && <>
                  <a href={br ? "/precos" : `#${ID_DA_SECAO_DE_PLANOS}`} data-medir="hero-planos">{br ? "A partir de" : "Desde"} {precoLegivelNoMercado(vendidos[0]!, mercado)}{t("/mês")}</a>
                  {" · "}<a href="#simular" data-medir="hero-simular">{br ? "Calcular meu custo" : "Calcular mi costo"}</a>
                </>}
                <p>{br ? vitrineBR.condicoes : `Se requiere tarjeta. Cobro automático después de ${DIAS_DE_TRIAL} días si no cancelas. La IA se paga aparte.`}</p>
                {contato && <a href={contato.whatsapp} data-medir="hero-whatsapp">{br ? vitrineBR.contato : "Consultar por WhatsApp ↗"}</a>}
                {br && (
                  <p>
                    <a href={`#${ID_DA_SECAO_DE_LIGACOES}`} data-medir="hero-ligacoes">
                      <strong>{"Novo:"}</strong> {CHAMADA_DO_TOPO}
                    </a>
                  </p>
                )}
              </div>
              <span className={styles.heroDemoNote}>
                {t("Prévia ilustrativa com dados fictícios")}
              </span>
            </div>

            <HeroCelularAtenza textos={textosHeroCelular} />
          </section>
        </div>

        <ConversaEmCena espanhol={idioma === "es"} />

        {/* Ligações atendidas pela IA — só no Brasil: o número da linha é brasileiro. */}
        {br && <SecaoLigacoesIA cadastro={cadastro} whatsappDeVendas={contato?.whatsapp} />}
        <SimuladorMensal mercado={mercado} planos={vendidos} es={!br} dias={DIAS_DE_TRIAL} whatsapp={contato?.whatsapp} />

        {/* 7. FlowNexa Interactive Features Showcase (Forest Textured + Wave) */}
        <RecursosInterativosAtenza textos={textosRecursosInterativos} marca={marca.nome} />

        {/* 8. Full Interactive Product Workspace Demo */}
        <section id="como-funciona" className={`${styles.section} ${styles.productSection}`}>
          <div className={styles.container}>
            <div className={styles.centerHeading}>
              <h2>{t("Explore o produto")}</h2>
              <p>{demo.instrucao}</p>
            </div>
            <ProdutoDemonstracao textos={produto} cenario={cenarioEstudio} marca={marca.nome} />
            <div className={styles.productBenefits}>
              <div>
                <History size={22} aria-hidden />
                <h3>{t("Um histórico para o time inteiro")}</h3>
                <p>{t("Todos acompanham o que já foi conversado.")}</p>
              </div>
              <div>
                <Users size={22} aria-hidden />
                <h3>{t("IA e pessoas, na mesma conversa")}</h3>
                <p>{t("O time assume quando o atendimento pede.")}</p>
              </div>
              <div>
                <SquareKanban size={22} aria-hidden />
                <h3>{t("O próximo passo fica à vista")}</h3>
                <p>{t("Organize os contatos e acompanhe as oportunidades.")}</p>
              </div>
            </div>
          </div>
        </section>

        {/* 9. FlowNexa Interactive Audience Tabs (4 Atenza Segments) */}
        <PublicosInterativosAtenza textos={textosPublicos} />

        {/* 10. Countries Available */}
        <PaisesDisponiveis idioma={visitante.idioma} />

        {/* 11. Integrations Marquee */}
        <section id="integracoes" className={`${styles.section} ${styles.integrationSection}`}>
          <div className={styles.container}>
            <div className={styles.centerHeading}>
              <h2>{t("Conecte o que sua operação já usa.")}</h2>
              <p>{t("Lojas, APIs e webhooks para trazer mais contexto ao atendimento.")}</p>
            </div>
          </div>
          <IntegracoesDaHome
            rotulo={t("Ferramentas e formas de conexão disponíveis")}
            pausar={t("Pausar animação")}
            continuar={t("Continuar animação")}
          />
          <div className={styles.integrationFoot}>
            <p>
              {t(
                "As conexões dependem do plano, das credenciais e das permissões de cada ferramenta.",
              )}
            </p>
            <Link href="/contato" className={styles.buttonOutline}>
              {t("Conversar sobre integrações")}
              <ArrowRight size={17} aria-hidden />
            </Link>
          </div>
        </section>

        {/* 12. Care / Context Video */}
        <section className={styles.careSection}>
          <div className={styles.careLayout}>
            <VideoDeContexto
              textos={{
                alt: t("Cena de atendimento com uma profissional usando headset"),
                semSom: t("Sem som"),
                pausar: t("Pausar vídeo de contexto"),
                tocar: t("Reproduzir vídeo de contexto"),
                indisponivel: t("A imagem continua disponível enquanto o vídeo não carrega."),
              }}
            />
            <div className={styles.careCopy}>
              <h2>
                {t("Automatize a rotina.")}
                <br />
                {t("Mantenha o cuidado.")}
              </h2>
              <p>
                {t(
                  "A IA ajuda no repetitivo. Sua equipe entra com atenção, contexto e autonomia quando o cliente precisa.",
                )}
              </p>
              <ul>
                <li>
                  <LockKeyhole size={22} aria-hidden />
                  <span>
                    <strong>{t("Acesso por pessoa")}</strong>
                    {t(
                      "Cada integrante entra com o próprio acesso e as permissões definidas pela empresa.",
                    )}
                  </span>
                </li>
                <li>
                  <History size={22} aria-hidden />
                  <span>
                    <strong>{t("Histórico compartilhado")}</strong>
                    {t("O contexto fica na conversa, mesmo quando muda quem atende.")}
                  </span>
                </li>
                <li>
                  <ShieldCheck size={22} aria-hidden />
                  <span>
                    <strong>{t("Limites definidos por você")}</strong>
                    {t("Configure o conhecimento, as instruções e a passagem para o time.")}
                  </span>
                </li>
              </ul>
              <Link href="/legal/privacy" className={styles.textLink}>
                {t("Conhecer a política de privacidade")}
                <ArrowRight size={17} aria-hidden />
              </Link>
            </div>
          </div>
        </section>

        {/* 13. Explainer Video */}
        <section className={styles.section}>
          <div className={`${styles.container} ${styles.explainerLayout}`}>
            <div className={styles.sectionHeading}>
              <h2>{t("Conheça antes de decidir.")}</h2>
              <p>
                {t(
                  "Dê o play e entenda como as conversas, a IA e o funil se conectam no dia a dia.",
                )}
              </p>
              <div className={styles.steps}>
                {[
                  [QrCode, t("Conecte o seu WhatsApp")],
                  [Bot, t("Ensine o atendente")],
                  [SquareKanban, t("Acompanhe pelo funil")],
                ].map(([Icone, texto], i) => {
                  const Icon = Icone as typeof QrCode;
                  return (
                    <div key={String(texto)}>
                      <span>{i + 1}</span>
                      <Icon size={21} aria-hidden />
                      <strong>{texto as string}</strong>
                    </div>
                  );
                })}
              </div>
            </div>
            <VideoExplicativo
              textos={video}
              className={styles.explainerCard}
              arquivo={apresentacao}
              proximoPasso={vendidos.length > 0 && (
                <div className={styles.videoNext}>
                  <Link href={cadastro} data-medir="video-cadastro" className={styles.button}>
                    {br ? `Testar por ${DIAS_DE_TRIAL} dias` : `Probar ${DIAS_DE_TRIAL} días`} →
                  </Link>
                  <a href="#simular" data-medir="video-simular">{br ? "Calcular meu custo" : "Calcular mi costo"}</a>
                  <small>{condicoes} {br ? vitrineBR.provedor : vitrineES.provedor}</small>
                </div>
              )}
            >
              <Image src={apresentacao.poster} alt="" fill sizes="(max-width: 767px) 100vw, 52vw" />
              <span className={styles.playCircle}>
                <Play size={27} fill="currentColor" aria-hidden />
              </span>
              <span className={styles.explainerLabel}>
                {t("Assistir à explicação")}
                <small>{t("Com áudio e legendas em português")}</small>
              </span>
            </VideoExplicativo>
          </div>
        </section>

        {/* 14. Live Localized Plans Section (Stripe Multi-Currency) */}
        {vendidos.length > 0 && (
          <section
            id={ID_DA_SECAO_DE_PLANOS}
            className={styles.pricingSection}
            aria-labelledby="planos-titulo"
          >
            <div className={styles.container}>
              <div className={styles.centerHeading}>
                <h2 id="planos-titulo">{t("Planos e preços")}</h2>
                <p>{`${trial}. ${condicoes}`}</p>
                {br && <p>{vitrineBR.provedor} <a href="/ajuda/chave-de-ia"><u>Veja como configurar a IA</u></a>.</p>}
              </div>
              <div className={styles.plans}>
                {vendidos.map((id) => {
                  const plano = PLANOS[id];
                  const destaque = id === "pro";
                  return (
                    <article
                      key={id}
                      className={`${styles.plan} ${destaque ? styles.featuredPlan : ""}`}
                    >
                      <div className={styles.planHeading}>
                        <h3>{t(plano.nome)}</h3>
                        {destaque && <span>{t("Recomendado")}</span>}
                      </div>
                      <p className={styles.price}>
                        {precoLegivelNoMercado(id, mercado)}
                        <small>{t("/mês")}</small>
                      </p>
                      <ul>
                        <li><Check size={17} aria-hidden />{br ? vitrineBR.agenda : vitrineES.agenda}</li>
                        {plano.destaques.map((d) => (
                          <li key={d}>
                            <Check size={17} aria-hidden />
                            {t(d)}
                          </li>
                        ))}
                      </ul>
                      <Link
                        href={`/signup?plano=${id}${br ? "" : "&lang=es"}`}
                        data-medir={`plano-${id}`}
                        className={destaque ? styles.buttonLight : styles.buttonOutline}
                      >
                        {br ? `Testar o ${plano.nome}` : `Probar ${t(plano.nome)}`}
                        <ArrowRight size={17} aria-hidden />
                      </Link>
                      <p className={styles.planTerms}>{condicoes}</p>
                    </article>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* 15. FlowNexa FAQ Showcase (Forest BG + White Rounded Panel) */}
        <section id="perguntas" className={styles.faqShowcase}>
          <div className={styles.faqPanel}>
            <div className={styles.faqLayout}>
              <div className={styles.sectionHeading}>
                <span className={styles.faqKicker}>{t("Perguntas frequentes")}</span>
                <h2>{t("Respostas antes do primeiro passo.")}</h2>
                <p>{t("O que costumam perguntar antes de assinar")}</p>
                <Link href="/contato" className={styles.textLink}>
                  {t("Fale com a gente")}
                  <ArrowRight size={17} aria-hidden />
                </Link>
              </div>
              <div className={styles.faq}>
                {faqHome.map((item) => (
                  <Pergunta
                    key={item.question}
                    pergunta={item.question}
                    resposta={item.answer}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 16. Final CTA Band */}
        <section className={styles.finalSection}>
          <div className={styles.container}>
            <h2>{t("A próxima conversa pode ser o começo de uma venda.")}</h2>
            <p>{t("Organize o atendimento. Dê contexto à equipe. Acompanhe o próximo passo.")}</p>
            <Link href={cadastro} data-medir="cta-final" className={styles.buttonLight}>
              {`${t("Começar com")} ${trial}`}
              <ArrowRight size={18} aria-hidden />
            </Link>
            <p className={styles.finalConditions}>{condicoes}</p>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={`${styles.container} ${styles.footerBottom}`}>
          <nav aria-label="Language">
            {SELETOR_DE_IDIOMA.map((item) => (
              <Link key={item.lang} href={item.href} hrefLang={item.lang} lang={item.lang}>
                {item.label}
              </Link>
            ))}
          </nav>
          {idioma === "pt-BR" && (
            <nav aria-label={t("Informações e contato")}>
              {LINKS_SEO.map((item) => (
                <Link key={item.href} href={item.href}>
                  {item.label}
                </Link>
              ))}
            </nav>
          )}
        </div>
        <div className={`${styles.container} ${styles.footerLead}`}>
          <div>
            <h2>{t("Ainda pensando?")}</h2>
            <p>
              {t(
                "Deixe seu e-mail. Mandamos o que aprendemos sobre atender por WhatsApp sem perder o cliente — e nada além disso.",
              )}
            </p>
          </div>
          <CapturaDeLead
            textos={textosDaCaptura}
            idioma={visitante.idioma}
            moeda={mercado.moeda}
            origem="rodape"
            className={styles.capture}
          />
        </div>
      </footer>
      <RodapeDoSite nome={marca.nome} idioma={idioma} />
    </div>
  );
}

function Marca({ marca }: { marca: MarcaDeSaida }) {
  if (simboloDaMarca(marca.nome) === SIMBOLO_ATENZA)
    return <LogotipoDoProduto nome={marca.nome} className="h-8 w-auto" />;
  if (marca.logoUrl)
    return <img src={marca.logoUrl} alt={marca.nome} className={styles.brandImage} />; // eslint-disable-line @next/next/no-img-element
  if (marcaEhADoProduto({ name: marca.nome, logoUrl: null }))
    return <LogotipoDoProduto nome={marca.nome} className="h-7 w-auto" />;
  return (
    <span className={styles.brand}>
      <SimboloDaMarca nome={marca.nome} className="size-8" decorativo />
      <span>{marca.nome}</span>
    </span>
  );
}

function Pergunta({ pergunta, resposta }: { pergunta: string; resposta: string }) {
  return (
    <details>
      <summary>
        {pergunta}
        <span aria-hidden>+</span>
      </summary>
      <p>{resposta}</p>
    </details>
  );
}

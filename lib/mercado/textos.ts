import { traduzir } from "@/lib/i18n/dicionario";

import type { IdiomaDoSite } from "./paises";

/**
 * O INGLÊS DA VITRINE — e por que ele não mora no dicionário do produto.
 *
 * ─── O buraco que este arquivo tapa ────────────────────────────────────────
 *
 * `lib/mercado/paises.ts` promete inglês à Índia, Indonésia, Malásia, África do
 * Sul e Itália. Sem este arquivo a promessa seria muda: `traduzir()` só conhece
 * `es`, e tudo que não é espanhol DEGRADA para português — de propósito, e bem,
 * porque lá dentro degradar é melhor que mostrar uma chave crua. Só que na
 * VITRINE degradar é perder a venda na primeira linha: um indiano abriria uma
 * página em português e fecharia.
 *
 * ─── Por que não basta acrescentar `en` a `IDIOMAS` ────────────────────────
 *
 * `IDIOMAS` é o que o PRODUTO serve, e `tests/unit/i18n-espanhol-cobre-a-tela`
 * cobra, para todo idioma dessa lista, tradução de TODA chave usada em
 * `app/`, `components/`, `hooks/` e `lib/` — hoje são milhares. Pôr `en` ali
 * significaria traduzir o sistema inteiro antes de a primeira página em inglês
 * subir, ou desligar o guarda. As duas saídas são piores que esta.
 *
 * A vitrine é um recorte pequeno e fechado — as frases de `app/page.tsx` e
 * as das páginas públicas ao lado dela. Ela pode ter inglês HOJE sem que o
 * produto precise ter.
 *
 * ─── O que impede este arquivo de apodrecer ────────────────────────────────
 *
 * Nada, na prosa. Quem impede é `tests/unit/vitrine-fala-ingles.test.ts`: ele
 * varre o AST das telas públicas declaradas e reprova toda chave de `t()` que
 * não tenha linha aqui. Frase nova na vitrine entra vermelha no mesmo dia —
 * que é o único jeito de um idioma inteiro não virar meia-tradução silenciosa.
 *
 * A chave é o texto em português, pela mesma razão do dicionário do produto:
 * quem lê o componente vê a frase.
 */
export const INGLES_DA_VITRINE: Readonly<Record<string, string>> = {
  "Disponível em": "Available in",
  países: "countries",
  "A mesma plataforma que atende empresas no México, na Espanha e na Argentina.":
    "The same platform serving businesses in Mexico, Spain and Argentina.",
  "Cada país tem página, idioma e preço do próprio mercado. Compare: aqui no Brasil, o mesmo plano sai pelo menor preço.":
    "Each country has its own page, language and local price. Compare: here in Brazil, the same plan has the lowest price.",
  "Cada país tem página, idioma e preço do próprio mercado.":
    "Each country has its own page, language and local price.",
  "Menor preço": "Lowest price",
  "Como conseguir a chave de IA": "How to get your AI key",
  "/mês": "/mo",
  "Veja em menos de 1 minuto": "See it in under a minute",
  "Empresa cadastrada no Reclame Aqui": "Company registered on Reclame Aqui",
  "Veja a nossa página e a nossa reputação.": "See our page and our reputation.",
  "Empresa cadastrada no Reclame Aqui — abrir página":
    "Company registered on Reclame Aqui — open page",
  "API, webhooks e MCP": "API, webhooks and MCP",
  Advocacia: "Law firms",
  Agenda: "Scheduling",
  "Agenda, lembretes e recepção organizada.": "Scheduling, reminders and an organized front desk.",
  "Agendamento com Google Agenda e Meet.": "Booking with Google Calendar and Meet.",
  Agências: "Agencies",
  "Assistir à demonstração": "Watch the demo",
  "Avisos e promoções para listas segmentadas.": "Notices and promotions to segmented lists.",
  "CRM e funil de vendas": "CRM and sales pipeline",
  "Cada negociação no seu lugar.": "Every deal in its place.",
  Campanhas: "Campaigns",
  "Cardápio e reservas no pico.": "Menu and bookings at peak hours.",
  "Chatbot para WhatsApp": "WhatsApp chatbot",
  "Clínicas e consultórios": "Clinics and practices",
  "Como comparar plataformas de atendimento.": "How to compare support platforms.",
  "Conecte qualquer sistema.": "Connect any system.",
  "Contatos distribuídos entre corretores.": "Leads distributed among agents.",
  "Conversas, agentes de IA e funil de vendas na prática.":
    "Conversations, AI agents and sales pipeline in practice.",
  "Crie a conta pelo site e conecte o WhatsApp da empresa.":
    "Sign up online and connect your business WhatsApp.",
  "Direitos do titular dentro do sistema.": "Data subject rights built in.",
  "Do interessado à matrícula.": "From inquiry to enrollment.",
  "Dúvidas antes de assinar.": "Questions before subscribing.",
  "E-commerce e lojas": "E-commerce and stores",
  "Escolas e cursos": "Schools and courses",
  "Exemplos de uso na região.": "Use cases in the region.",
  "Follow-up automático": "Automatic follow-up",
  Funcionalidades: "Features",
  "Guia de escolha": "Buyer's guide",
  Imobiliárias: "Real estate",
  Multiatendimento: "Shared inbox",
  "O produto funcionando, com legendas.": "The product in action, with captions.",
  "Orçamentos com retorno.": "Quotes that get answered.",
  "Pedidos e catálogo dentro da conversa.": "Orders and catalog inside the chat.",
  "Prestadores de serviço": "Service providers",
  "Relatórios e SLA": "Reports and SLA",
  "Respondem com as informações do seu negócio.": "They answer with your business information.",
  "Respostas automáticas 24 horas.": "Automatic replies 24/7.",
  "Respostas rápidas sobre planos e uso.": "Quick answers about plans and usage.",
  "Restaurantes e delivery": "Restaurants and delivery",
  Segmentos: "Industries",
  "Shopify, WooCommerce, Nuvemshop, API e webhooks.":
    "Shopify, WooCommerce, Nuvemshop, API and webhooks.",
  "São Paulo e Grande SP": "São Paulo metro area",
  "Tempo de resposta e satisfação.": "Response time and satisfaction.",
  "Teste 7 dias sem cobrança": "Try 7 days free of charge",
  "Triagem e histórico com sigilo.": "Triage and history, confidentially.",
  "Uma conta por cliente, com a sua marca.": "One account per client, with your brand.",
  "Ver integrações": "See integrations",
  "Volta a falar com quem parou.": "Re-engages people who went quiet.",
  "Vários atendentes no mesmo número.": "Several agents on one number.",
  Recursos: "Features",
  "Pagamento seguro": "Secure payment",
  "Processado pela Stripe. Não guardamos o número do seu cartão.":
    "Processed by Stripe. We never store your card number.",
  "Dados protegidos": "Protected data",
  "Tratamento conforme a LGPD, com DPA e lista de subprocessadores publicados.":
    "Handled under Brazil's LGPD, with a published DPA and subprocessor list.",
  "WhatsApp oficial": "Official WhatsApp",
  "Conexão pela API oficial do WhatsApp, da Meta.":
    "Connected through Meta's official WhatsApp API.",
  "Cancele quando quiser, em um clique, sem falar com ninguém.":
    "Cancel anytime in one click, without talking to anyone.",
  Produto: "Product",
  "Planos e preços": "Plans and pricing",
  "Demonstração em vídeo": "Video demo",
  Soluções: "Solutions",
  Ajuda: "Help",
  "Cancelamento e reembolso": "Cancellation and refunds",
  Segurança: "Security",
  "Acordo de tratamento de dados (DPA)": "Data processing agreement (DPA)",
  Subprocessadores: "Subprocessors",
  "Segurança e garantias": "Security and guarantees",
  "WhatsApp que atende e vende 24h: vários atendentes no mesmo número, agentes de IA com as informações do seu negócio e CRM com histórico de cada cliente.":
    "WhatsApp that serves and sells 24/7: several agents on one number, AI agents trained on your business and a CRM with every customer's history.",
  "Atendimento e vendas por WhatsApp para empresas de todo o Brasil.":
    "WhatsApp customer service and sales for businesses across Brazil.",
  // ── Navegação e ações ──────────────────────────────────────────────────
  "Como funciona": "How it works",
  Planos: "Pricing",
  Entrar: "Sign in",
  "Criar conta": "Create account",

  // ── Topo ───────────────────────────────────────────────────────────────

  // ── O trial passou a pedir cartão (7 dias sem cobrança) ───────────────
  // A chave acima atende telas que ainda a usam; a vitrine fala pelas de
  // baixo. "sem cartão" saiu porque virou mentira — ver lib/billing/planos.ts.
  "dias sem cobrança": "days with no charge",

  // ── Com a Atenza / Sem a Atenza ────────────────────────────────────────

  Voltar: "Back",

  // ── Fechamento e rodapé ────────────────────────────────────────────────

  "Termos de uso": "Terms of use",
  "Política de Privacidade": "Privacy Policy",

  // ── A conversa de exemplo ──────────────────────────────────────────────
  //
  // Traduzida, não transposta: "Sou do centro" vira um bairro que quem lê em
  // inglês reconhece, e o prazo segue o mesmo. Uma vitrine que mostra endereço
  // brasileiro a um comprador indiano está mostrando o cliente de outra pessoa.

  // ── Documentos legais e contato ────────────────────────────────────────
  //
  // Só a MOLDURA. O corpo dos documentos já nasce trilíngue em
  // `lib/legal/documentos.ts` — ele não passa por aqui nem pelo dicionário.
  Documentos: "Documents",
  Assunto: "Subject",
  Mensagem: "Message",
  "Seu nome": "Your name",
  "Seu e-mail": "Your email",
  "Enviar mensagem": "Send message",
  "Enviando...": "Sending...",
  "Atualizado em": "Updated on",
  "Fale com a gente": "Talk to us",
  "Todos os documentos": "All documents",
  "o operador desta instalação": "the operator of this installation",
  "As regras de uso do sistema.": "The rules for using the system.",
  "Quais dados são tratados, por quanto tempo e quais são os seus direitos.":
    "Which data is processed, for how long, and what your rights are.",
  "Transparência sobre como este sistema trata o seu dinheiro, os seus dados e o número da sua empresa.":
    "Transparency about how this system handles your money, your data and your company's number.",
  "Ficou com dúvida sobre qualquer um destes pontos?": "Still unsure about any of this?",
  "Dúvida sobre planos, pedido de demonstração, problema com a conta ou relato de falha de segurança — tudo chega no mesmo lugar e é lido por gente.":
    "A question about pricing, a demo request, an account problem or a security report — it all lands in the same place and a person reads it.",
  "Mensagem recebida. A resposta vai para o e-mail que você informou.":
    "Message received. The reply will go to the email address you gave us.",
  "Não foi possível enviar agora. Tente de novo em instantes.":
    "We could not send it right now. Please try again in a moment.",
  "Esta instalação ainda não tem endereço de suporte configurado. Procure quem administra o sistema.":
    "This installation has no support address configured yet. Contact whoever administers the system.",
  Fechar: "Close",

  // ── A saída da lista ───────────────────────────────────────────────────
  // Esta tela é a ÚLTIMA que o estrangeiro lê. Meia-tradução aqui é a frase
  // final antes de a pessoa decidir se sai pela porta ou pelo botão de spam —
  // e o botão de spam não atinge o e-mail, atinge o domínio.
  "Sair da lista": "Leave the list",
  "Ao confirmar, seu e-mail deixa de receber as nossas mensagens. Não é preciso entrar em conta nenhuma.":
    "Once you confirm, your email stops receiving our messages. No account sign-in needed.",
  "Confirmar saída": "Confirm",
  "Pronto, você saiu.": "Done, you are out.",
  "Seu e-mail foi removido da lista. Nenhuma mensagem nova será enviada para ele.":
    "Your email was removed from the list. No new message will be sent to it.",
  "Este link não vale mais.": "This link is no longer valid.",
  "Pode ter sido cortado pelo seu programa de e-mail. Abra o link mais recente que recebeu, ou escreva para a gente que tiramos você da lista à mão.":
    "Your email app may have cut it short. Open the most recent link you received, or write to us and we will take you off the list by hand.",
  "Não deu para concluir agora.": "We could not finish right now.",
  "Você continua na lista. Tente de novo em instantes — e se insistir em falhar, escreva para a gente.":
    "You are still on the list. Try again in a moment — and if it keeps failing, write to us.",
  "Tentar de novo": "Try again",
  "Agentes de IA": "AI agents",
  "Perguntas frequentes": "Frequently asked questions",
  "Navegação principal": "Main navigation",
  Integrações: "Integrations",
  "Abrir navegação": "Open navigation",
};

/** As chaves do catálogo vêm de PLANOS, portanto não são literais no JSX da vitrine. */
const INGLES_DOS_PLANOS: Readonly<Record<string, string>> = {
  Essencial: "Essential",
  Pro: "Pro",
  Ilimitado: "Unlimited",
  "1 número de WhatsApp": "1 WhatsApp number",
  "Até 3 pessoas no time": "Up to 3 team members",
  "Atendente de IA com a sua base de conhecimento": "AI agent with your knowledge base",
  "Funil, contatos e histórico completos": "Full pipeline, contacts and history",
  "Até 3 números de WhatsApp": "Up to 3 WhatsApp numbers",
  "Até 10 pessoas no time": "Up to 10 team members",
  "Follow-up automático e campanhas": "Automatic follow-ups and campaigns",
  "Relatórios e metas de atendimento": "Support reports and goals",
  "Números de WhatsApp sem limite": "Unlimited WhatsApp numbers",
  "Time sem limite": "Unlimited team members",
  "API e webhooks liberados": "API and webhooks included",
  "Suporte prioritário": "Priority support",
};

/**
 * O texto da vitrine no idioma de quem chegou.
 *
 * Português e espanhol seguem pelo dicionário do produto — a vitrine não tem
 * uma segunda tradução em espanhol, e ter duas seria garantir que elas
 * divergissem. O inglês é o único que mora aqui.
 *
 * Falta de inglês DEGRADA para o português, como em todo o resto do produto, e
 * não lança: uma frase sem tradução não pode derrubar a página de vendas. Quem
 * garante que isso não acontece na prática é o guarda de teste, não esta
 * função — degradação é a rede, não o plano.
 */
export function textoDoSite(texto: string, idioma: IdiomaDoSite): string {
  if (idioma === "en") return INGLES_DA_VITRINE[texto] ?? INGLES_DOS_PLANOS[texto] ?? texto;
  return traduzir(texto, idioma);
}

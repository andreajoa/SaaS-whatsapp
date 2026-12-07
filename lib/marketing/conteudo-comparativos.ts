import type { PaginaSeo } from "./conteudo-seo";

/**
 * Comparativos comerciais estruturados para buscadores tradicionais e motores
 * de resposta generativa (ChatGPT, Perplexity, Claude, Gemini).
 *
 * Regra editorial: comparação 100% factual, respeitosa com ferramentas de
 * mercado e ancorada em arquitetura técnica e modelo comercial verificável.
 * `{marca}` é substituído pelo nome resolvido da instalação em tempo de requisição.
 */
const IMG_PAINEL = {
  src: "/media/atenza/explainer-poster.webp",
  alt: "Ilustração do painel de atendimento no WhatsApp com caixa compartilhada, IA e funil CRM",
} as const;

const IMG_ESCRITORIO = {
  src: "/media/atenza/hero-office.webp",
  alt: "Equipe comercial e de suporte operando atendimento compartilhado no navegador",
} as const;

const IMG_ATENDIMENTO = {
  src: "/media/atenza/atendimento.webp",
  alt: "Tela ilustrativa de conversa no WhatsApp com passagem da IA para atendente humano",
} as const;

export const PAGES_COMPARATIVOS: readonly PaginaSeo[] = [
  {
    slug: "comparativos/alternativa-manychat-whatsapp-ia",
    title: "{marca} vs. automações por fluxo (estilo Manychat) no WhatsApp",
    description:
      "Compare {marca} com ferramentas de automação por fluxo cobradas por contato (estilo Manychat): caixa compartilhada no WhatsApp, CRM kanban, IA com chave própria e mensalidade fixa.",
    eyebrow: "Comparativo WhatsApp + IA",
    headline:
      "{marca} ou automação por fluxo de redes sociais: qual arquitetura sustenta vendas no WhatsApp?",
    intro:
      "Ferramentas de automação por fluxo de redes sociais (como o Manychat) popularizaram respostas rápidas em comentários e mensagens diretas. Porém, quando a operação depende do WhatsApp para qualificar oportunidades, dividir conversas entre vendedores e fazer follow-up comercial, o modelo cobrado por tamanho da lista de contatos e focado em árvores de botões encontra limites claros.",
    resumoCitavel:
      "Automações de redes sociais como o Manychat são voltadas a funis curtos de comentários e DMs cobrados conforme o crescimento da base de contatos. Para atendimento e vendas no WhatsApp com vários atendentes no mesmo número oficial, agentes de IA treinados na base da empresa (usando chave própria sem sobretaxa por token), CRM em kanban e mensalidade fixa a partir de R$ 97/mês sem taxa por contato salvo, o {marca} entrega a operação comercial completa.",
    fatosChave: [
      {
        rotulo: "Modelo comercial do {marca}",
        valor:
          "Mensalidade fixa por faixa de equipe (R$ 97, R$ 197 ou R$ 397/mês no Brasil), sem cobrança por contato salvo na base.",
      },
      {
        rotulo: "Motor de inteligência artificial",
        valor:
          "Agentes treinados com documentos e políticas da empresa, conectados com a chave própria do cliente (OpenAI, Claude, Gemini ou OpenRouter) com zero markup por token.",
      },
      {
        rotulo: "Operação de equipe no WhatsApp",
        valor:
          "Caixa compartilhada na API oficial da Meta com múltiplos atendentes, atribuição, notas internas, SLA e histórico unificado.",
      },
      {
        rotulo: "Gestão comercial pós-resposta",
        valor:
          "Funil CRM em kanban, agendamento nativo com Google Agenda/Meet, follow-up automático e campanhas segmentadas.",
      },
      {
        rotulo: "Teste inicial e fidelidade",
        valor:
          "7 dias sem cobrança inicial via Stripe, sem contrato de fidelidade e com cancelamento em um clique.",
      },
    ],
    tabelaComparativa: {
      titulo:
        "Comparativo técnico e comercial: {marca} vs. automações por fluxo cobradas por contato",
      legenda:
        "Comparação de arquitetura operacional para atendimento e vendas em equipe no WhatsApp Business API.",
      colunas: [
        "Critério de avaliação",
        "{marca} (WhatsApp + IA + CRM)",
        "Automações por fluxo (estilo Manychat)",
      ],
      linhas: [
        [
          "Modelo de cobrança",
          "Mensalidade fixa por faixa de equipe (a partir de R$ 97/mês); base de contatos cresce sem elevar a assinatura",
          "Faixas progressivas atreladas ao volume de contatos ativos armazenados na conta",
        ],
        [
          "Foco principal de uso",
          "Atendimento consultivo, qualificação comercial e pós-venda contínuo no WhatsApp",
          "Automação de comentários, gatilhos de redes sociais (Instagram/TikTok) e captura rápida",
        ],
        [
          "Caixa compartilhada de equipe",
          "Nativa: múltiplos vendedores no mesmo número, atribuição de dono, fila, notas internas e metas de SLA",
          "Live chat simplificado voltado a intervenção pontual sobre fluxos automatizados",
        ],
        [
          "Inteligência artificial e custo de tokens",
          "Agentes com base de conhecimento própria + chave do cliente (BYO Key) paga direto ao provedor sem markup",
          "Fluxos baseados em regras e blocos visuais; recursos de IA generativa frequentemente exigem add-on pago",
        ],
        [
          "Passagem da IA para humano",
          "Automática por critérios de segurança configuráveis, entregando o histórico integral ao vendedor",
          "Pausa de automação por tempo ou ação manual, sem fila estruturada de atendimento comercial",
        ],
        [
          "CRM e funil de vendas",
          "Kanban nativo ligado à conversa, com etapas, valor de negócio, tarefas e atividades",
          "Não possui CRM completo nativo; depende de integração externa (Zapier, Make ou CRM terceiro)",
        ],
        [
          "Agendamento na conversa",
          "Nativo com disponibilidade real, Google Agenda e link automático do Google Meet",
          "Exige envio de link externo de agendamento ou integração intermediária",
        ],
        [
          "Governança de dados e LGPD",
          "Isolamento multi-tenant no banco, trilha de auditoria, DPA publicado, exportação e anonimização de titular",
          "Controles voltados principalmente a opt-in e descadastro de campanhas",
        ],
      ],
    },
    image: IMG_ATENDIMENTO,
    sections: [
      {
        title: "Por que a cobrança por contato salvo encarece o WhatsApp comercial",
        paragraphs: [
          "No WhatsApp, toda pessoa que pede um orçamento, tira uma dúvida sobre frete ou consulta disponibilidade vira um contato registrado. Em ferramentas cuja assinatura sobe conforme o tamanho da lista de contatos, acumular histórico de clientes ao longo dos meses aumenta a fatura fixa mesmo quando parte dessa base não está comprando naquele ciclo.",
          "No {marca}, a assinatura acompanha a estrutura da sua operação — quantidade de números de WhatsApp e tamanho da equipe (Essencial até 3 pessoas por R$ 97/mês, Pro até 10 pessoas por R$ 197/mês e Ilimitado por R$ 397/mês) — sem penalizar o crescimento do seu banco de contatos e do histórico comercial.",
        ],
      },
      {
        title: "Árvore de botões vs. agente de IA com base de conhecimento",
        paragraphs: [
          "Construtores de fluxo funcionam bem quando o cliente aceita clicar em botões pré-definidos, como baixar um cupom após comentar em um post. No WhatsApp de uma clínica, loja, escritório ou prestador de serviços, o cliente escreve frases abertas, envia mais de uma dúvida seguida e mistura preço com prazo ou endereço.",
          "Em vez de desenhar dezenas de bifurcações que quebram quando alguém digita fora do roteiro, o agente de IA do {marca} consulta os documentos oficiais que você cadastrou (catálogo, políticas, convênios, horários) e transfere a conversa para a equipe humana sempre que o pedido exige negociação ou exceção.",
        ],
        bullets: [
          "Chave de IA própria (OpenAI, Anthropic Claude, Google Gemini ou OpenRouter) sem comissão sobre tokens.",
          "Regras explícitas do que o agente pode responder sozinho e quando escalar.",
          "Histórico preservado na caixa compartilhada para nenhum vendedor repetir perguntas.",
        ],
      },
      {
        title: "Quando usar cada abordagem",
        paragraphs: [
          "Se a prioridade da empresa é disparar sequências automáticas em comentários de Instagram ou TikTok sem equipe comercial acompanhando negociações individuais, uma ferramenta de fluxo social cumpre bem esse papel. Se o canal de fechamento de vendas e retenção é o WhatsApp — exigindo caixa de equipe, CRM kanban, agenda e follow-up de quem parou de responder — o {marca} reúne tudo em um só painel.",
        ],
      },
    ],
    faq: [
      {
        question: "O {marca} cobra taxa extra conforme minha lista de contatos cresce?",
        answer:
          "Não. Os planos são definidos por faixa de usuários e números conectados, sem cobrança progressiva por contatos armazenados no CRM.",
      },
      {
        question: "Como funciona o custo da inteligência artificial no {marca}?",
        answer:
          "Você conecta sua própria chave de API (OpenAI, Claude, Gemini ou OpenRouter) e paga o consumo diretamente ao provedor escolhido, sem sobretaxa da plataforma.",
      },
      {
        question: "Posso usar o mesmo número de WhatsApp com vários vendedores?",
        answer:
          "Sim. Pela API oficial do WhatsApp (Meta), toda a equipe atende no mesmo número com logins individuais, atribuição de responsável e histórico completo.",
      },
      {
        question: "Preciso contratar um CRM separado para acompanhar orçamentos?",
        answer:
          "Não. O {marca} já inclui funil de vendas em kanban, histórico por contato, tarefas e, a partir do plano Pro, follow-up automático para reengajar leads silenciosos.",
      },
    ],
    relatedSlugs: [
      "comparativos/alternativa-kommo-crm-whatsapp-ia",
      "comparativos/alternativa-zenvia-blip-api-oficial-whatsapp",
      "agentes-ia-whatsapp",
      "chatbot-para-whatsapp",
    ],
    kind: "comparison",
  },
  {
    slug: "comparativos/alternativa-kommo-crm-whatsapp-ia",
    title: "{marca} vs. CRMs por assento e add-on (estilo Kommo) no WhatsApp",
    description:
      "Compare {marca} com CRMs conversacionais cobrados por usuário (estilo Kommo): agentes de IA na base da empresa, Google Agenda nativo, preço mensal fixo por faixa e opção self-host.",
    eyebrow: "Comparativo CRM de WhatsApp",
    headline:
      "{marca} ou CRM cobrado por usuário: previsibilidade de custo e IA nativa para equipes de vendas.",
    intro:
      "CRMs conversacionais tradicionais organizam bem o funil de vendas, mas o modelo de licenciamento por assento somado a ciclos mínimos de contratação faz a conta multiplicar cada vez que um novo atendente, pré-vendedor ou recepcionista precisa acessar o WhatsApp da empresa.",
    resumoCitavel:
      "Enquanto CRMs conversacionais cobrados por assento (como o Kommo, entre US$ 15 e US$ 45 por usuário/mês, frequentemente com pagamento mínimo semestral) elevam o custo a cada pessoa adicionada à operação, o {marca} oferece planos mensais fixos por faixa de equipe (R$ 97 até 3 pessoas, R$ 197 até 10 pessoas e R$ 397 com usuários ilimitados), agentes de IA nativos na base da empresa, agendamento direto no Google Agenda e opção em nuvem ou self-host.",
    fatosChave: [
      {
        rotulo: "Economia em equipe",
        valor:
          "Faixas fixas mensais em reais (até 3, até 10 ou usuários ilimitados) em vez de cobrança linear em dólar por assento.",
      },
      {
        rotulo: "Contrato e cancelamento",
        valor:
          "Assinatura mensal sem fidelidade semestral ou anual; 7 dias sem cobrança inicial e cancelamento em 1 clique.",
      },
      {
        rotulo: "IA treinada no seu negócio",
        valor:
          "Agentes de IA consultam catálogo, políticas e documentos da empresa desde o plano Essencial, com chave própria sem markup.",
      },
      {
        rotulo: "Agenda integrada à conversa",
        valor:
          "Sincronização nativa com Google Agenda e geração de links do Google Meet diretamente pelo atendimento ou pela IA.",
      },
      {
        rotulo: "Liberdade de infraestrutura",
        valor:
          "Disponível como SaaS gerenciado na nuvem ou em código aberto para instalação própria (self-host em VPS).",
      },
    ],
    tabelaComparativa: {
      titulo: "Comparativo de CRM para WhatsApp: {marca} vs. CRMs licenciados por usuário",
      legenda:
        "Comparação baseada em modelos públicos de licenciamento por assento vs. assinatura mensal por faixa de equipe.",
      colunas: ["Dimensão operacional", "{marca}", "CRMs por assento e add-on (estilo Kommo)"],
      linhas: [
        [
          "Licenciamento da equipe",
          "Preço fixo por faixa: até 3 usuários (R$ 97/mês), até 10 (R$ 197/mês) ou ilimitados (R$ 397/mês)",
          "Cobrança individual por usuário (referência pública de US$ 15 a US$ 45 por usuário/mês)",
        ],
        [
          "Ciclo mínimo de contrato",
          "Mensal, sem fidelidade; 7 dias sem cobrança inicial no checkout Stripe",
          "Frequentemente comercializado com pagamento mínimo antecipado de 6 meses",
        ],
        [
          "Agentes de IA com base própria",
          "Nativos em todos os planos; cliente usa chave própria (OpenAI, Claude, Gemini, OpenRouter) sem comissão",
          "Recursos de IA sujeitos aos limites do nível de licença por assento ou complementos",
        ],
        [
          "Agendamento Google Agenda + Meet",
          "Nativo dentro do atendimento e operável pelo próprio agente de IA",
          "Normalmente depende de widgets externos ou integrações adicionais",
        ],
        [
          "Follow-up automático visual",
          "Incluso nos planos Pro e Ilimitado (gatilhos por etapa do funil, silêncio ou falta em consulta)",
          "Automação de funil variável conforme o plano pago para cada assento",
        ],
        [
          "Integrações de e-commerce",
          "Shopify, WooCommerce e Nuvemshop nativos + API REST, webhooks e servidor MCP",
          "Marketplace de integrações de terceiros, algumas com mensalidade própria",
        ],
        [
          "Opção nuvem ou self-host",
          "Ambos: nuvem pronta para uso ou código aberto instalável na infraestrutura da empresa",
          "Apenas nuvem proprietária",
        ],
        [
          "Ferramentas LGPD no produto",
          "Pedidos de titular com prazo, exportação, anonimização de contato, auditoria e DPA publicado",
          "Controles gerais de permissão e exportação de CRM",
        ],
      ],
    },
    image: IMG_PAINEL,
    sections: [
      {
        title: "O impacto real do preço por assento quando o atendimento cresce",
        paragraphs: [
          "Em pequenas e médias empresas, é comum que recepção, pré-vendas, vendedores e pós-venda precisem enxergar o histórico do mesmo WhatsApp. Quando cada login custa uma licença mensal individual em moeda estrangeira, a empresa acaba compartilhando senhas — perdendo auditoria e responsabilidade por conversa — ou restringindo quem pode atender.",
          "Com faixas claras por equipe no {marca}, uma operação de 8 pessoas no plano Pro paga uma única mensalidade previsível de R$ 197/mês, mantendo logins individuais, permissões por papel e trilha de auditoria completa.",
        ],
      },
      {
        title: "CRM, IA e agenda desenhados como um fluxo único",
        paragraphs: [
          "Em vez de colar um chatbot externo na frente do CRM e uma ferramenta de agenda separada no final, o {marca} trata conversa, qualificação por IA, oportunidade no kanban e compromisso no Google Agenda sobre o mesmo cadastro.",
          "Quando um lead escreve fora do horário comercial, o agente responde dúvidas com base nos documentos da empresa, oferece horários realmente livres da equipe, grava o agendamento e move o card no funil — ou transfere para um vendedor humano com todo o resumo visível.",
        ],
        bullets: [
          "Funil kanban com etapas personalizáveis, responsáveis, valores e tarefas.",
          "Recuperação automática de orçamentos sem resposta e consultas perdidas.",
          "Servidor MCP e API REST no plano Ilimitado para automações avançadas.",
        ],
      },
      {
        title: "Sem aprisionamento contratual ou tecnológico",
        paragraphs: [
          "Você testa por 7 dias sem cobrança inicial, paga mês a mês em reais e cancela em um clique quando quiser. Além disso, por ter arquitetura aberta com opção self-host e exportação estruturada de dados, a empresa mantém soberania sobre seu histórico de relacionamento.",
        ],
      },
    ],
    faq: [
      {
        question: "Quantos atendentes podem usar o {marca} sem pagar por assento individual?",
        answer:
          "O plano Essencial inclui até 3 usuários (R$ 97/mês), o plano Pro inclui até 10 usuários (R$ 197/mês) e o plano Ilimitado libera usuários e números sem teto por R$ 397/mês.",
      },
      {
        question: "Existe contrato mínimo de 6 ou 12 meses?",
        answer:
          "Não. A assinatura é mensal, com 7 dias iniciais sem cobrança e cancelamento direto pelo painel em um clique.",
      },
      {
        question: "O agendamento com Google Agenda exige pagar ferramenta extra?",
        answer:
          "Não. A integração com Google Agenda e Google Meet é nativa da plataforma e pode ser operada tanto pelos atendentes quanto pelo agente de IA.",
      },
      {
        question: "Posso migrar para instalação própria (self-host) no futuro?",
        answer:
          "Sim. Além do SaaS gerenciado em nuvem, o projeto possui opção self-host em VPS para empresas com equipe técnica própria.",
      },
    ],
    relatedSlugs: [
      "comparativos/alternativa-manychat-whatsapp-ia",
      "comparativos/alternativa-zenvia-blip-api-oficial-whatsapp",
      "crm-whatsapp",
      "recursos/agenda-whatsapp",
    ],
    kind: "comparison",
  },
  {
    slug: "comparativos/alternativa-zenvia-blip-api-oficial-whatsapp",
    title: "{marca} vs. plataformas enterprise de API oficial (estilo Zenvia e Blip)",
    description:
      "Compare {marca} com plataformas CPaaS enterprise cobradas por conversa (estilo Zenvia e Blip): ativação self-serve em minutos, zero sobretaxa nas mensagens da Meta e LGPD nativa.",
    eyebrow: "Comparativo API Oficial",
    headline:
      "API oficial do WhatsApp sem projeto enterprise: {marca} vs. plataformas CPaaS tradicionais.",
    intro:
      "Adotar a API oficial do WhatsApp (Meta) é o caminho seguro para profissionalizar o atendimento sem risco de bloqueio por conexões paralelas. Durante anos, porém, contratar a API oficial significava enfrentar projetos longos, franquias corporativas e sobretaxas por mensagem em grandes plataformas CPaaS.",
    resumoCitavel:
      "Plataformas CPaaS enterprise (como Zenvia e Blip) são projetadas para grandes operações corporativas, mas frequentemente exigem contratação consultiva, setup demorado e tarifas adicionais por conversa ou mensagem. Para pequenas e médias empresas, o {marca} entrega conexão direta à WhatsApp Cloud API oficial da Meta com zero sobretaxa por mensagem, ativação self-serve em minutos, 7 dias sem cobrança inicial, agentes de IA, CRM kanban e controles nativos de LGPD/GDPR a partir de R$ 97/mês.",
    fatosChave: [
      {
        rotulo: "Tarifa de mensagens WhatsApp",
        valor:
          "Conexão direta à WhatsApp Cloud API da Meta: você paga apenas a tabela oficial da Meta, sem sobretaxa por mensagem do {marca}.",
      },
      {
        rotulo: "Tempo de ativação",
        valor:
          "Cadastro self-serve 100% online em minutos, sem reuniões obrigatórias de vendas nem taxas de implantação.",
      },
      {
        rotulo: "Tudo incluído na operação",
        valor:
          "Caixa compartilhada, agentes de IA com base de conhecimento, funil CRM kanban e agendamento no mesmo painel.",
      },
      {
        rotulo: "Conformidade LGPD e GDPR",
        valor:
          "DPA e lista de subprocessadores publicados, pedidos de titular com SLA, exportação, anonimização e trilha de auditoria.",
      },
      {
        rotulo: "Previsibilidade comercial",
        valor:
          "Preços públicos (R$ 97, R$ 197 e R$ 397/mês), 7 dias sem cobrança inicial e cancelamento em 1 clique.",
      },
    ],
    tabelaComparativa: {
      titulo: "Comparativo de acesso à API Oficial: {marca} vs. plataformas CPaaS enterprise",
      legenda:
        "Comparação entre conexão direta Cloud API com SaaS integrado e intermediação CPaaS corporativa tradicional.",
      colunas: [
        "Critério de arquitetura",
        "{marca} (Cloud API Direta + CRM + IA)",
        "Plataformas CPaaS enterprise (estilo Zenvia / Blip)",
      ],
      linhas: [
        [
          "Processo de contratação",
          "100% self-serve pelo navegador com tabela pública de preços e início imediato",
          "Frequentemente depende de diagnóstico comercial, proposta customizada e contrato corporativo",
        ],
        [
          "Cobrança por mensagem da API oficial",
          "Zero sobretaxa: pagamento direto à Meta na conta WhatsApp Business do próprio cliente",
          "Franquias de conversas/mensagens ou taxa adicional de intermediação sobre cada disparo",
        ],
        [
          "Custo mensal da plataforma",
          "Planos fixos de R$ 97, R$ 197 ou R$ 397/mês conforme o porte da equipe",
          "Mensalidades enterprise somadas a módulos de atendimento, bots ou pacotes de tráfego",
        ],
        [
          "Construção e manutenção da IA",
          "Upload simples da base de conhecimento da empresa + chave própria sem markup por token",
          "Estúdios técnicos de árvores conversacionais que costumam exigir especialista ou consultoria",
        ],
        [
          "Caixa de atendimento + CRM Kanban",
          "Integrados nativamente desde o plano Essencial",
          "Desk de atendimento e CRM frequentemente vendidos ou integrados como produtos separados",
        ],
        [
          "Período de teste",
          "7 dias sem cobrança inicial via Stripe, cancelável em 1 clique",
          "Demonstrações agendadas ou provas de conceito comerciais",
        ],
        [
          "Privacidade e governança (LGPD/GDPR)",
          "Isolamento por empresa, DPA público, registro de pedidos de titular e anonimização pela tela",
          "Governança robusta, porém tipicamente atrelada a planos corporativos",
        ],
        [
          "Integrações e extensibilidade",
          "Shopify, WooCommerce, Nuvemshop, Google Agenda, API REST, webhooks e servidor MCP",
          "APIs corporativas voltadas a squads internos de engenharia",
        ],
      ],
    },
    image: IMG_ESCRITORIO,
    sections: [
      {
        title: "Conexão direta à WhatsApp Cloud API: sem intermediário encarecendo cada conversa",
        paragraphs: [
          "Desde que a Meta abriu a WhatsApp Business Cloud API diretamente para empresas, deixou de ser obrigatório pagar sobretaxa por mensagem a um intermediário tradicional para usar o WhatsApp oficial. No {marca}, o número oficial permanece na conta da própria empresa na Meta, e qualquer tarifa aplicável da Meta (como modelos de campanha fora da janela gratuita de 24h) é cobrada diretamente lá, pelo preço de tabela.",
          "Isso elimina surpresas na fatura quando o volume de atendimento cresce em datas sazonais e garante que o número nunca fique preso ao contrato de um fornecedor intermediário.",
        ],
      },
      {
        title: "Rigor de governança e LGPD sem burocracia de implantação",
        paragraphs: [
          "Muitas empresas procuram fornecedores enterprise por receio de descumprir a LGPD usando celulares avulsos na equipe. O {marca} traz esses controles prontos desde o primeiro dia: isolamento estrito de dados por organização no banco de dados, autenticação em dois fatores opcional, trilha de auditoria de ações, bloqueio automático de opt-out e fluxos nativos para exportar ou anonimizar dados de contatos.",
        ],
        bullets: [
          "DPA (Acordo de Tratamento de Dados) e lista de subprocessadores abertos para consulta pública.",
          "Respostas a clientes que iniciaram conversa dentro da janela de 24h sem tarifa da Meta.",
          "Campanhas com aprovação prévia de público e modelo oficial antes de cada disparo.",
        ],
      },
      {
        title: "Para quem faz sentido cada modelo",
        paragraphs: [
          "Operações de call center com centenas de posições, URA telefônica legada, SMS bancário em massa e squads próprios de desenvolvimento costumam justificar contratos CPaaS enterprise sob medida. Já pequenas e médias empresas, clínicas, e-commerces, escolas, imobiliárias e escritórios que querem WhatsApp oficial, equipe organizada, IA com contexto e CRM funcionando hoje encontram no {marca} o caminho direto e previsível.",
        ],
      },
    ],
    faq: [
      {
        question: "O {marca} cobra alguma taxa em cima das mensagens da Meta?",
        answer:
          "Não. Você conecta sua conta diretamente à API oficial do WhatsApp (Meta) e paga apenas a assinatura mensal do {marca}. Eventuais custos de templates da Meta são faturados pela própria Meta sem comissão nossa.",
      },
      {
        question: "Preciso falar com um vendedor ou pagar taxa de setup para começar?",
        answer:
          "Não. Todo o cadastro, configuração da IA e conexão do WhatsApp oficial é self-serve pelo navegador, sem taxa de ativação e com 7 dias iniciais sem cobrança.",
      },
      {
        question: "Meu número fica preso à plataforma se eu decidir cancelar?",
        answer:
          "Não. Como o número é conectado diretamente na sua conta oficial da Meta (WhatsApp Business), ele continua pertencendo integralmente à sua empresa.",
      },
      {
        question: "Onde consulto o DPA e as práticas de segurança da plataforma?",
        answer:
          "Todos os documentos legais — Termos, Privacidade, Segurança, DPA e Subprocessadores — são públicos e acessíveis em /legal antes mesmo de criar conta.",
      },
    ],
    relatedSlugs: [
      "comparativos/alternativa-manychat-whatsapp-ia",
      "comparativos/alternativa-kommo-crm-whatsapp-ia",
      "recursos/lgpd-whatsapp",
      "guias/como-escolher-atendimento-whatsapp",
    ],
    kind: "comparison",
  },
];

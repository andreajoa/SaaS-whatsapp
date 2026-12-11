/**
 * Textos e números da home do Atenza como atendente de WhatsApp e ligação.
 *
 * Decisão de 11/12/2026: o Atenza atende só o Brasil (em reais, em português)
 * e a América Latina (em dólar, em espanhol), no mesmo layout e na mesma
 * paleta do Contractor AI Receptionist. Os minutos, números e o preço do
 * minuto extra abaixo são os do plano aprovado naquele dia; o preço mensal NÃO
 * mora aqui, vem de `lib/mercado/paises.ts`.
 */

import type { PlanoId } from "@/lib/billing/planos";

export type IdiomaDaHomeVoz = "pt-BR" | "es";

export interface VozDoPlano {
  /** Minutos de ligação incluídos por mês. */
  readonly minutos: number;
  /** Números de telefone locais incluídos. */
  readonly numeros: number;
}

export interface RegraDeVoz {
  readonly planos: Readonly<Record<PlanoId, VozDoPlano>>;
  /** Preço do minuto além do incluído, já escrito na moeda do mercado. */
  readonly minutoExtra: string;
}

export const VOZ_POR_IDIOMA: Readonly<Record<IdiomaDaHomeVoz, RegraDeVoz>> = {
  "pt-BR": {
    planos: {
      essencial: { minutos: 100, numeros: 1 },
      pro: { minutos: 300, numeros: 1 },
      ilimitado: { minutos: 800, numeros: 2 },
    },
    minutoExtra: "R$ 0,60",
  },
  es: {
    planos: {
      essencial: { minutos: 150, numeros: 1 },
      pro: { minutos: 600, numeros: 1 },
      ilimitado: { minutos: 1500, numeros: 2 },
    },
    minutoExtra: "US$ 0,12",
  },
};

export interface LinhaDeExemplo {
  time: string;
  trade: string;
  caller: string;
  summary: string;
  status: string;
  value: string;
}

export interface TextosDaHomeVoz {
  faixa: string;
  faixaDireita: string;
  menu: { href: string; rotulo: string }[];
  entrar: string;
  ctaCurto: string;
  selo: string;
  titulo: string;
  subtitulo: (precoInicial: string) => string;
  ctaPrincipal: string;
  ctaSecundario: string;
  avisoDoTeste: string;
  garantias: string[];
  palco: {
    badge: string;
    sub: string;
    pilula: string;
    pilulaDetalhe: string;
    segurancaTitulo: string;
    segurancaTexto: string;
    exemplos: LinhaDeExemplo[];
  };
  metricas: { value: number; suffix?: string; label: string; detail: string }[];
  comoFuncionaTitulo: string;
  passos: { step: string; title: string; body: string }[];
  planosTitulo: string;
  planosSubtitulo: string;
  porMes: string;
  maisPopular: string;
  minutosIncluidos: (minutos: string, extra: string) => string;
  numerosIncluidos: (n: number) => string;
  destaques: Readonly<Record<PlanoId, string[]>>;
  botaoDoPlano: string;
  notaDosPlanos: string;
  rodapeSobre: string;
  rodapeProduto: string;
  rodapeRegioes: string;
  regioes: { rotulo: string; href: "/" | "/es" }[];
  rodapeLegal: string;
  linksProduto: { href: string; rotulo: string }[];
  linksLegais: { href: string; rotulo: string }[];
  direitos: string;
}

const PT: TextosDaHomeVoz = {
  faixa: "Atendimento por IA para negócios do Brasil e da América Latina ·",
  faixaDireita: "Atende 24h por dia, no WhatsApp e no telefone",
  menu: [
    { href: "#como-funciona", rotulo: "Como funciona" },
    { href: "#planos", rotulo: "Planos" },
    { href: "/contato", rotulo: "Contato" },
  ],
  entrar: "Entrar",
  ctaCurto: "Testar 7 dias",
  selo: "Seu telefone toca enquanto você atende. A IA responde.",
  titulo: "A atendente de IA que responde o WhatsApp e as ligações do seu negócio.",
  subtitulo: (preco) =>
    `Responde na hora, 24 horas por dia, no WhatsApp e no telefone. Tira dúvidas, agenda e passa para a sua equipe com o resumo da conversa. Planos a partir de ${preco} por mês, com minutos de ligação e número brasileiro incluídos.`,
  ctaPrincipal: "Começar o teste de 7 dias",
  ctaSecundario: "Ver os planos",
  avisoDoTeste:
    "O teste pede cartão. Nada é cobrado nos 7 dias; se você não cancelar, a mensalidade começa no 7º dia.",
  garantias: [
    "Conecta o WhatsApp que você já usa",
    "Número brasileiro incluso no plano",
    "Minutos fixos por mês, sem surpresa",
    "Cancele quando quiser, pelo painel",
    "A IA diz que é IA quando perguntam",
    "Dados tratados conforme a LGPD",
  ],
  palco: {
    badge: "Central de atendimento ao vivo",
    sub: "Exemplos · negócios fictícios",
    pilula: "Atende no primeiro toque",
    pilulaDetalhe: "WhatsApp + ligação · 24h",
    segurancaTitulo: "Quando precisa de uma pessoa",
    segurancaTexto:
      "Se o cliente pede um atendente ou o assunto é delicado, a IA passa a conversa para a sua equipe com todo o histórico.",
    exemplos: [
      {
        time: "08:14",
        trade: "CLÍNICA",
        caller: "Juliana · São Paulo, SP",
        summary: "Pediu uma limpeza: consulta marcada para quinta às 15h, com lembrete na véspera",
        status: "AGENDADO",
        value: "LIGAÇÃO",
      },
      {
        time: "19:42",
        trade: "LOJA",
        caller: "Pedro · Belo Horizonte, MG",
        summary: "Perguntou o prazo de entrega: respondido e pedido passado para o vendedor",
        status: "PASSADO À EQUIPE",
        value: "WHATSAPP",
      },
      {
        time: "23:05",
        trade: "SALÃO",
        caller: "Camila · Curitiba, PR",
        summary: "Mandou mensagem fora do horário: horário de sábado às 10h reservado",
        status: "AGENDADO",
        value: "WHATSAPP",
      },
    ],
  },
  metricas: [
    { value: 24, suffix: "h", label: "Por dia", detail: "Inclusive fim de semana e feriado" },
    { value: 2, label: "Canais", detail: "WhatsApp e ligação no mesmo atendimento" },
    { value: 7, label: "Dias de teste", detail: "Sem cobrança até o 7º dia" },
    { value: 6, label: "Países atendidos", detail: "Brasil, México, Colômbia, Chile, Peru e Argentina" },
  ],
  comoFuncionaTitulo: "No ar em minutos, sem reunião de venda.",
  passos: [
    {
      step: "01",
      title: "Conecte o seu WhatsApp",
      body: "Leia o QR Code no painel e o Atenza passa a responder no número que os seus clientes já conhecem.",
    },
    {
      step: "02",
      title: "Ensine o seu negócio",
      body: "Coloque serviços, preços, horários e dúvidas comuns. A IA responde com o que você ensinou e chama a equipe quando não sabe.",
    },
    {
      step: "03",
      title: "Ligue o atendimento por telefone",
      body: "Use o número brasileiro incluso no plano, ou desvie para ele as ligações que você não consegue atender.",
    },
  ],
  planosTitulo: "Preço fixo por mês. Sem cobrança por conversa.",
  planosSubtitulo: "Valores em reais. Todos os planos começam com 7 dias de teste.",
  porMes: "/mês",
  maisPopular: "Mais escolhido",
  minutosIncluidos: (minutos, extra) => `${minutos} minutos de ligação · ${extra} o minuto extra`,
  numerosIncluidos: (n) => (n === 1 ? "1 número brasileiro incluso" : `${n} números brasileiros inclusos`),
  destaques: {
    essencial: [
      "1 WhatsApp conectado",
      "Até 3 pessoas no time",
      "IA com a base de conhecimento do seu negócio",
      "Funil, contatos e histórico completos",
    ],
    pro: [
      "Até 3 WhatsApps conectados",
      "Até 10 pessoas no time",
      "Follow-up automático e campanhas",
      "Relatórios e metas de atendimento",
    ],
    ilimitado: [
      "WhatsApps sem limite",
      "Time sem limite",
      "API e webhooks liberados",
      "Suporte prioritário",
    ],
  },
  botaoDoPlano: "Começar o teste de 7 dias",
  notaDosPlanos:
    "O teste pede cartão e não cobra nada nos 7 dias. Se você não cancelar, a mensalidade começa no 7º dia e renova todo mês.",
  rodapeSobre:
    "Atendente de IA para WhatsApp e ligações, para negócios do Brasil e da América Latina.",
  rodapeProduto: "Produto",
  rodapeRegioes: "Regiões",
  regioes: [
    { rotulo: "Brasil (R$ · Português)", href: "/" },
    { rotulo: "América Latina (US$ · Espanhol)", href: "/es" },
  ],
  rodapeLegal: "Legal",
  linksProduto: [
    { href: "#como-funciona", rotulo: "Como funciona" },
    { href: "#planos", rotulo: "Planos" },
    { href: "/contato", rotulo: "Contato" },
    { href: "/login", rotulo: "Entrar" },
  ],
  linksLegais: [
    { href: "/legal/terms", rotulo: "Termos de uso" },
    { href: "/legal/privacy", rotulo: "Privacidade" },
  ],
  direitos: "Todos os direitos reservados.",
};

const ES: TextosDaHomeVoz = {
  faixa: "Atención con IA para negocios de Brasil y América Latina ·",
  faixaDireita: "Atiende las 24 horas, en WhatsApp y por teléfono",
  menu: [
    { href: "#como-funciona", rotulo: "Cómo funciona" },
    { href: "#planos", rotulo: "Planes" },
    { href: "/contato", rotulo: "Contacto" },
  ],
  entrar: "Entrar",
  ctaCurto: "Probar 7 días",
  selo: "Tu teléfono suena mientras atiendes. La IA responde.",
  titulo: "La recepcionista con IA que responde el WhatsApp y las llamadas de tu negocio.",
  subtitulo: (precio) =>
    `Responde al instante, las 24 horas, en WhatsApp y por teléfono. Resuelve dudas, agenda citas y pasa la conversación a tu equipo con un resumen. Planes desde ${precio} al mes, con minutos de llamada incluidos.`,
  ctaPrincipal: "Empezar la prueba de 7 días",
  ctaSecundario: "Ver los planes",
  avisoDoTeste:
    "La prueba pide tarjeta. No se cobra nada en los 7 días; si no cancelas, la mensualidad empieza el día 7.",
  garantias: [
    "Conecta el WhatsApp que ya usas",
    "Número local incluido en el plan",
    "Minutos fijos al mes, sin sorpresas",
    "Cancela cuando quieras, desde el panel",
    "La IA dice que es IA cuando se lo preguntan",
    "Precios en dólares, iguales en toda la región",
  ],
  palco: {
    badge: "Central de atención en vivo",
    sub: "Ejemplos · negocios ficticios",
    pilula: "Atiende al primer tono",
    pilulaDetalhe: "WhatsApp + llamada · 24 h",
    segurancaTitulo: "Cuando hace falta una persona",
    segurancaTexto:
      "Si el cliente pide hablar con alguien o el tema es delicado, la IA pasa la conversación a tu equipo con todo el historial.",
    exemplos: [
      {
        time: "08:14",
        trade: "CLÍNICA",
        caller: "Valentina · Ciudad de México",
        summary: "Pidió una limpieza dental: cita el jueves a las 15:00, con recordatorio un día antes",
        status: "AGENDADO",
        value: "LLAMADA",
      },
      {
        time: "19:42",
        trade: "TIENDA",
        caller: "Mateo · Bogotá",
        summary: "Preguntó el plazo de entrega: respondido y pedido pasado al vendedor",
        status: "PASADO AL EQUIPO",
        value: "WHATSAPP",
      },
      {
        time: "23:05",
        trade: "SALÓN",
        caller: "Sofía · Santiago",
        summary: "Escribió fuera de horario: turno del sábado a las 10:00 reservado",
        status: "AGENDADO",
        value: "WHATSAPP",
      },
    ],
  },
  metricas: [
    { value: 24, suffix: " h", label: "Al día", detail: "También fines de semana y feriados" },
    { value: 2, label: "Canales", detail: "WhatsApp y llamada en la misma atención" },
    { value: 7, label: "Días de prueba", detail: "Sin cobro hasta el día 7" },
    { value: 6, label: "Países", detail: "México, Colombia, Chile, Perú, Argentina y Brasil" },
  ],
  comoFuncionaTitulo: "Funcionando en minutos, sin reuniones de venta.",
  passos: [
    {
      step: "01",
      title: "Conecta tu WhatsApp",
      body: "Escanea el código QR en el panel y Atenza empieza a responder en el número que tus clientes ya conocen.",
    },
    {
      step: "02",
      title: "Enséñale tu negocio",
      body: "Carga servicios, precios, horarios y preguntas frecuentes. La IA responde con lo que le enseñaste y llama al equipo cuando no sabe.",
    },
    {
      step: "03",
      title: "Activa la atención telefónica",
      body: "Usa el número local incluido en el plan o desvía hacia él las llamadas que no alcanzas a atender. En Colombia y Perú, las llamadas empiezan por WhatsApp.",
    },
  ],
  planosTitulo: "Precio fijo al mes. Sin cobro por conversación.",
  planosSubtitulo: "Precios en dólares (USD). Todos los planes empiezan con 7 días de prueba.",
  porMes: "/mes",
  maisPopular: "El más elegido",
  minutosIncluidos: (minutos, extra) => `${minutos} minutos de llamada · ${extra} el minuto extra`,
  numerosIncluidos: (n) => (n === 1 ? "1 número local incluido" : `${n} números locales incluidos`),
  destaques: {
    essencial: [
      "1 WhatsApp conectado",
      "Hasta 3 personas en el equipo",
      "IA con la base de conocimiento de tu negocio",
      "Embudo, contactos e historial completos",
    ],
    pro: [
      "Hasta 3 WhatsApp conectados",
      "Hasta 10 personas en el equipo",
      "Seguimiento automático y campañas",
      "Reportes y metas de atención",
    ],
    ilimitado: [
      "WhatsApp sin límite",
      "Equipo sin límite",
      "API y webhooks habilitados",
      "Soporte prioritario",
    ],
  },
  botaoDoPlano: "Empezar la prueba de 7 días",
  notaDosPlanos:
    "La prueba pide tarjeta y no cobra nada en los 7 días. Si no cancelas, la mensualidad empieza el día 7 y se renueva cada mes.",
  rodapeSobre:
    "Recepcionista con IA para WhatsApp y llamadas, para negocios de Brasil y América Latina.",
  rodapeProduto: "Producto",
  rodapeRegioes: "Regiones",
  regioes: [
    { rotulo: "Brasil (R$ · Portugués)", href: "/" },
    { rotulo: "América Latina (US$ · Español)", href: "/es" },
  ],
  rodapeLegal: "Legal",
  linksProduto: [
    { href: "#como-funciona", rotulo: "Cómo funciona" },
    { href: "#planos", rotulo: "Planes" },
    { href: "/contato", rotulo: "Contacto" },
    { href: "/login", rotulo: "Entrar" },
  ],
  linksLegais: [
    { href: "/legal/terms", rotulo: "Términos de uso" },
    { href: "/legal/privacy", rotulo: "Privacidad" },
  ],
  direitos: "Todos los derechos reservados.",
};

export const TEXTOS_DA_HOME_VOZ: Readonly<Record<IdiomaDaHomeVoz, TextosDaHomeVoz>> = {
  "pt-BR": PT,
  es: ES,
};

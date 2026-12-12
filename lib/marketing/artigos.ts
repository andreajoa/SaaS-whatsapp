import { mercadoDoPais, moedasCobraveis, precoLegivelNoMercado } from "@/lib/mercado/paises";
/**
 * GUIAS DE COMPRA POR PAÍS — o conteúdo que responde à busca de quem ainda
 * está escolhendo ("mejor CRM para WhatsApp en México", "best WhatsApp CRM").
 *
 * Regra editorial: só fatos verificáveis. Preço de concorrente sai de fonte
 * pública e vem com a data em que foi conferido; nada de "somos os melhores"
 * nem número de resultado inventado. `{marca}` vira o nome da instalação.
 */

import type { FatoChave, TabelaComparativa } from "./conteudo-seo";

export interface Artigo {
  readonly slug: string;
  readonly caminho: string;
  readonly idioma: "es" | "en";
  readonly hreflang: string;
  readonly pais: string;
  readonly title: string;
  readonly description: string;
  readonly h1: string;
  readonly intro: string;
  readonly resumoCitavel?: string;
  readonly fatosChave?: readonly FatoChave[];
  readonly tabelaComparativa?: TabelaComparativa;
  readonly modificadoEm?: string;
  readonly atualizado: string;
  readonly sections: readonly {
    readonly title: string;
    readonly paragraphs: readonly string[];
    readonly bullets?: readonly string[];
  }[];
  readonly faq: readonly { readonly question: string; readonly answer: string }[];
  readonly fontes: readonly { readonly rotulo: string; readonly href: string }[];
  readonly cta: { readonly texto: string; readonly href: string; readonly rotulo: string };
}

const CRITERIOS_ES = [
  "API oficial de WhatsApp (Meta): evita el bloqueo del número por apps no oficiales.",
  "Varios asesores en el mismo número, con historial y responsable de cada conversación.",
  "Agente de IA que responde con la información de su negocio y pasa a una persona cuando hace falta.",
  "Embudo de ventas y seguimiento automático para no perder a quien dejó de responder.",
  "Precio claro en su moneda, sin contrato de permanencia, y prueba antes de pagar.",
];

function precioInicial(pais: string) {
  const mercado = mercadoDoPais(pais);
  return moedasCobraveis().has(mercado.moeda)
    ? precoLegivelNoMercado("essencial", mercado)
    : "Consulte la disponibilidad de cobro en esta moneda.";
}

export const ARTIGOS: readonly Artigo[] = [
  {
    "slug": "crm-whatsapp-mexico",
    "caminho": "/es/guias/crm-whatsapp-mexico",
    "idioma": "es",
    "hreflang": "es-MX",
    "pais": "MX",
    "title": "CRM para WhatsApp multiagente en México | Precios para pymes",
    "description": "Compare el costo en pesos mexicanos de atender con un solo número, repartir cotizaciones y programar el seguimiento.",
    "h1": "¿Cuánto cuesta un CRM para WhatsApp en México si somos tres vendedores?",
    "intro": "Una tienda de muebles recibe pedidos de medidas, fotos y cotizaciones. Si cambia el turno, el siguiente vendedor necesita saber qué modelo eligió el cliente y cuándo espera una respuesta.",
    "resumoCitavel": "Para tres vendedores que comparten un número, el plan inicial de {marca} incluye la bandeja de equipo y el CRM. Si necesita que el sistema retome cotizaciones automáticamente, compare también el plan Pro.",
    "fatosChave": [
      {
        "rotulo": "Precio mensual inicial (MXN)",
        "valor": precioInicial("MX")
      },
      {
        "rotulo": "Capacidad inicial",
        "valor": "1 número y hasta 3 usuarios"
      }
    ],
    "atualizado": "12 de diciembre de 2026",
    "modificadoEm": "2026-12-12",
    "sections": [
      {
        "title": "Cómo probar el embudo con una cotización",
        "paragraphs": [
          "Abra una oportunidad para un comedor de seis sillas. Asigne un vendedor y registre la fecha de entrega solicitada. Al enviar el presupuesto, mueva la oportunidad a Cotización enviada. Pida a otro vendedor que encuentre la medida y la próxima tarea sin consultar al primero."
        ]
      },
      {
        "title": "Qué sumar al precio mensual",
        "paragraphs": [
          "El consumo de IA se paga al proveedor elegido. Meta puede cobrar por determinados mensajes. Para estimar el total, sume esos importes al plan según el uso previsto."
        ]
      }
    ],
    "faq": [
      {
        "question": "¿Pago tres suscripciones si somos tres personas?",
        "answer": "Un solo plan inicial cubre a los tres usuarios en un número. Para comparar con una tarifa por usuario, multiplique esa tarifa por tres y agregue los cargos de uso de cada opción."
      },
      {
        "question": "¿Cuándo empieza el cobro?",
        "answer": "La prueba de 7 días requiere tarjeta. Si mantiene la suscripción, el cobro empieza al terminar la prueba. Puede cancelar antes desde el panel."
      }
    ],
    "fontes": [
      {
        "rotulo": "Planes y límites de {marca}",
        "href": "/es/mexico"
      },
      {
        "rotulo": "Tarifas de WhatsApp Business Platform",
        "href": "https://business.whatsapp.com/products/platform-pricing"
      }
    ],
    "cta": {
      "texto": "Revise los planes en MXN y elija según su equipo.",
      "href": "/es/mexico",
      "rotulo": "Consultar planes"
    }
  },
  {
    "slug": "crm-whatsapp-colombia",
    "caminho": "/es/guias/crm-whatsapp-colombia",
    "idioma": "es",
    "hreflang": "es-CO",
    "pais": "CO",
    "title": "WhatsApp multiagente en Colombia | Precio y CRM para asesores",
    "description": "Organice ventas y soporte en una línea de WhatsApp. Revise el costo en pesos colombianos y pruebe un cambio de turno sin perder el historial.",
    "h1": "¿Cómo atender un mismo WhatsApp con varios asesores en Colombia?",
    "intro": "Un cliente pregunta por el envío de un repuesto y luego pide cambiar la dirección. Si dos asesores contestan por separado, el pedido puede salir con datos distintos.",
    "resumoCitavel": "Conecte la línea de la empresa a una bandeja compartida. Dé acceso individual a cada asesor, asigne la conversación y deje registrada la dirección confirmada antes de pasar el caso a despachos.",
    "fatosChave": [
      {
        "rotulo": "Precio mensual inicial (COP)",
        "valor": precioInicial("CO")
      },
      {
        "rotulo": "Capacidad inicial",
        "valor": "1 número y hasta 3 usuarios"
      }
    ],
    "atualizado": "12 de diciembre de 2026",
    "modificadoEm": "2026-12-12",
    "sections": [
      {
        "title": "Prueba de cambio de turno",
        "paragraphs": [
          "Pida a ventas que reciba una consulta de prueba. Transfiera la conversación a soporte con la referencia del pedido. Desde la segunda cuenta, verifique que se vean el responsable y el último acuerdo antes de contestar."
        ]
      },
      {
        "title": "Qué sumar al precio mensual",
        "paragraphs": [
          "El consumo de IA se paga al proveedor elegido. Meta puede cobrar por determinados mensajes. Para estimar el total, sume esos importes al plan según el uso previsto."
        ]
      }
    ],
    "faq": [
      {
        "question": "¿Necesito una línea por asesor?",
        "answer": "No. Hasta tres personas pueden trabajar con un número en el plan inicial. Si va a separar las líneas por sucursal, compare la cantidad de números incluida en cada plan."
      },
      {
        "question": "¿Cuándo empieza el cobro?",
        "answer": "La prueba de 7 días requiere tarjeta. Si mantiene la suscripción, el cobro empieza al terminar la prueba. Puede cancelar antes desde el panel."
      }
    ],
    "fontes": [
      {
        "rotulo": "Planes y límites de {marca}",
        "href": "/es/colombia"
      },
      {
        "rotulo": "Tarifas de WhatsApp Business Platform",
        "href": "https://business.whatsapp.com/products/platform-pricing"
      }
    ],
    "cta": {
      "texto": "Revise los planes en COP y elija según su equipo.",
      "href": "/es/colombia",
      "rotulo": "Consultar planes"
    }
  },
  {
    "slug": "turnos-whatsapp-argentina",
    "caminho": "/es/guias/turnos-whatsapp-argentina",
    "idioma": "es",
    "hreflang": "es-AR",
    "pais": "AR",
    "title": "Turnos por WhatsApp con IA para consultorios en Argentina",
    "description": "Probá la reserva de turnos con Google Calendar, revisá qué pasa cuando se ocupa un horario y consultá el precio en dólares para Argentina.",
    "h1": "¿Cómo dar turnos por WhatsApp fuera del horario del consultorio?",
    "intro": "Una persona pide un turno para después de las 17 cuando la recepción ya cerró. Necesita saber qué días hay lugar sin esperar hasta la mañana siguiente.",
    "resumoCitavel": "Configurá la duración de cada consulta, el calendario del profesional y la zona horaria del consultorio. La IA puede ofrecer horarios disponibles por WhatsApp y dejar las excepciones a recepción.",
    "fatosChave": [
      {
        "rotulo": "Precio mensual inicial (USD)",
        "valor": precioInicial("AR")
      },
      {
        "rotulo": "Capacidad inicial",
        "valor": "1 número y hasta 3 usuarios"
      }
    ],
    "atualizado": "12 de diciembre de 2026",
    "modificadoEm": "2026-12-12",
    "sections": [
      {
        "title": "Probá una agenda con dos profesionales",
        "paragraphs": [
          "Bloqueá las 17 del martes en un calendario y dejá libre el otro. Pedí un turno con el primer profesional. Revisá que las alternativas respeten esa elección y que el turno confirmado figure una sola vez."
        ]
      },
      {
        "title": "Qué sumar al precio mensual",
        "paragraphs": [
          "El consumo de IA se paga al proveedor elegido. Meta puede cobrar por determinados mensajes. Para estimar el total, sume esos importes al plan según el uso previsto."
        ]
      }
    ],
    "faq": [
      {
        "question": "¿Puede responder preguntas clínicas?",
        "answer": "Derivá las consultas clínicas a una persona. Para probar la reserva usá datos ficticios y limitá las respuestas de la IA a cuestiones administrativas."
      },
      {
        "question": "¿Cuándo empieza el cobro?",
        "answer": "La prueba de 7 días requiere tarjeta. Si mantiene la suscripción, el cobro empieza al terminar la prueba. Puede cancelar antes desde el panel."
      }
    ],
    "fontes": [
      {
        "rotulo": "Planes y límites de {marca}",
        "href": "/es/argentina"
      },
      {
        "rotulo": "Tarifas de WhatsApp Business Platform",
        "href": "https://business.whatsapp.com/products/platform-pricing"
      }
    ],
    "cta": {
      "texto": "Revise los planes en USD y elija según su equipo.",
      "href": "/es/argentina",
      "rotulo": "Consultar planes"
    }
  },
  {
    "slug": "agendamiento-whatsapp-chile",
    "caminho": "/es/guias/agendamiento-whatsapp-chile",
    "idioma": "es",
    "hreflang": "es-CL",
    "pais": "CL",
    "title": "Agendamiento de horas por WhatsApp con IA en Chile",
    "description": "Configure la agenda de un centro de estética en Chile, pruebe los cupos entre reservas y calcule el costo mensual en pesos chilenos.",
    "h1": "¿Cómo agendar horas por WhatsApp según la duración del servicio?",
    "intro": "Quedan treinta minutos entre dos reservas. Una clienta quiere una sesión de una hora. Un espacio libre en el calendario puede ser demasiado corto para atenderla.",
    "resumoCitavel": "Registre la duración y los horarios de cada servicio. Conecte Google Calendar y pruebe que la IA ofrezca una hora que deje espacio para la sesión completa.",
    "fatosChave": [
      {
        "rotulo": "Precio mensual inicial (CLP)",
        "valor": precioInicial("CL")
      },
      {
        "rotulo": "Capacidad inicial",
        "valor": "1 número y hasta 3 usuarios"
      }
    ],
    "atualizado": "12 de diciembre de 2026",
    "modificadoEm": "2026-12-12",
    "sections": [
      {
        "title": "Cómo comprobar la disponibilidad",
        "paragraphs": [
          "Cree dos servicios de 20 y 60 minutos. Deje media hora libre antes de la próxima reserva. Consulte por cada servicio en conversaciones distintas y revise que solo el primero quepa en ese intervalo."
        ]
      },
      {
        "title": "Qué sumar al precio mensual",
        "paragraphs": [
          "El consumo de IA se paga al proveedor elegido. Meta puede cobrar por determinados mensajes. Para estimar el total, sume esos importes al plan según el uso previsto."
        ]
      }
    ],
    "faq": [
      {
        "question": "¿Qué reviso si dos sedes tienen horarios distintos?",
        "answer": "Compruebe qué profesional atiende en cada sede y qué calendario está conectado. Confirme la dirección con la clienta antes de cerrar la reserva."
      },
      {
        "question": "¿Cuándo empieza el cobro?",
        "answer": "La prueba de 7 días requiere tarjeta. Si mantiene la suscripción, el cobro empieza al terminar la prueba. Puede cancelar antes desde el panel."
      }
    ],
    "fontes": [
      {
        "rotulo": "Planes y límites de {marca}",
        "href": "/es/chile"
      },
      {
        "rotulo": "Tarifas de WhatsApp Business Platform",
        "href": "https://business.whatsapp.com/products/platform-pricing"
      }
    ],
    "cta": {
      "texto": "Revise los planes en CLP y elija según su equipo.",
      "href": "/es/chile",
      "rotulo": "Consultar planes"
    }
  },
  {
    "slug": "whatsapp-multiagente-peru",
    "caminho": "/es/guias/whatsapp-multiagente-peru",
    "idioma": "es",
    "hreflang": "es-PE",
    "pais": "PE",
    "title": "WhatsApp multiagente para ventas en Perú | Precio en soles",
    "description": "Compare el costo en soles de una bandeja multiagente con CRM. Siga un pedido desde la consulta por stock hasta la entrega.",
    "h1": "¿Cómo organizar pedidos de WhatsApp con varios vendedores en Perú?",
    "intro": "Una tienda recibe consultas por tallas mientras prepara los envíos. El equipo necesita diferenciar una pregunta por disponibilidad de una compra confirmada.",
    "resumoCitavel": "Use una bandeja multiagente para repartir los chats y un embudo para separar consulta, cotización, pago verificado y despacho. Asigne un responsable a cada pedido.",
    "fatosChave": [
      {
        "rotulo": "Precio mensual inicial (PEN)",
        "valor": precioInicial("PE")
      },
      {
        "rotulo": "Capacidad inicial",
        "valor": "1 número y hasta 3 usuarios"
      }
    ],
    "atualizado": "12 de diciembre de 2026",
    "modificadoEm": "2026-12-12",
    "sections": [
      {
        "title": "Del mensaje al despacho",
        "paragraphs": [
          "Simule un pedido de dos pares de zapatillas. Registre talla y distrito. Cambie una talla antes de confirmar. Compruebe que la persona encargada del despacho vea la última elección y que el equipo valide el pago por su canal habitual."
        ]
      },
      {
        "title": "Qué sumar al precio mensual",
        "paragraphs": [
          "El consumo de IA se paga al proveedor elegido. Meta puede cobrar por determinados mensajes. Para estimar el total, sume esos importes al plan según el uso previsto."
        ]
      }
    ],
    "faq": [
      {
        "question": "¿La IA puede prometer stock sin revisar el inventario?",
        "answer": "Si el catálogo no refleja las existencias actuales, configure una derivación al vendedor para confirmar la disponibilidad antes de comprometer la entrega."
      },
      {
        "question": "¿Cuándo empieza el cobro?",
        "answer": "La prueba de 7 días requiere tarjeta. Si mantiene la suscripción, el cobro empieza al terminar la prueba. Puede cancelar antes desde el panel."
      }
    ],
    "fontes": [
      {
        "rotulo": "Planes y límites de {marca}",
        "href": "/es/peru"
      },
      {
        "rotulo": "Tarifas de WhatsApp Business Platform",
        "href": "https://business.whatsapp.com/products/platform-pricing"
      }
    ],
    "cta": {
      "texto": "Revise los planes en PEN y elija según su equipo.",
      "href": "/es/peru",
      "rotulo": "Consultar planes"
    }
  },
  {
    slug: "crm-whatsapp-espana",
    caminho: "/es/guias/crm-whatsapp-espana",
    idioma: "es",
    hreflang: "es-ES",
    pais: "ES",
    title: "Cómo elegir una herramienta de atención al cliente por WhatsApp en España (2026)",
    description:
      "Qué debe tener una plataforma de WhatsApp para empresas en España: API oficial, RGPD, varios agentes, IA y precio sin permanencia.",
    h1: "Cómo elegir una herramienta de WhatsApp para empresas en España",
    intro:
      "En España cada vez más clientes prefieren escribir por WhatsApp para pedir cita o un presupuesto. Una plataforma profesional permite atender con varios agentes, responder fuera de horario con IA y cumplir con el RGPD. Esto es lo que conviene revisar.",
    atualizado: "12 de octubre de 2026",
    sections: [
      {
        title: "Lo que no puede faltar",
        paragraphs: ["Revise estos puntos antes de contratar:"],
        bullets: [
          "API oficial de WhatsApp: la app de WhatsApp Business en el móvil de un empleado plantea problemas con el RGPD y no sirve para equipos.",
          "Contrato de encargado del tratamiento y lista de subencargados disponibles.",
          "Varios agentes en el mismo número, con historial.",
          "IA que responde con la información de su negocio y deriva a una persona.",
          "Precio claro, sin permanencia.",
        ],
      },
      {
        title: "Cuánto cuesta en España",
        paragraphs: [
          "Como referencia pública: Superchat publica planes de 79, 129 y 249 € al mes; Callbell cobra entre 15 y 20 € por usuario más el módulo de WhatsApp. {marca} cobra desde 49 € al mes por empresa, sin permanencia y con 7 días sin coste.",
          "Pregunte por los costes de Meta por mensaje (las respuestas a quien le escribió dentro de 24 horas no tienen coste de Meta) y por el coste de la IA.",
        ],
      },
    ],
    faq: [
      {
        question: "¿Es legal usar WhatsApp con clientes según el RGPD?",
        answer:
          "Con la API oficial y las garantías adecuadas (contrato de encargado, bases legales, derechos de los interesados) se puede usar. Consulte su caso con su delegado de protección de datos.",
      },
    ],
    fontes: [
      {
        rotulo: "Precios de Superchat (omr.com)",
        href: "https://omr.com/en/reviews/product/superchat/pricing",
      },
      { rotulo: "Precios de Callbell (callbell.eu)", href: "https://www.callbell.eu/en/pricing/" },
    ],
    cta: {
      texto: "Pruebe {marca} 7 días sin coste.",
      href: "/es/espana",
      rotulo: "Ver {marca} para España",
    },
  },
  {
    slug: "best-whatsapp-crm",
    caminho: "/en/guides/best-whatsapp-crm",
    idioma: "en",
    hreflang: "en-US",
    pais: "US",
    title: "How to choose a WhatsApp CRM for your small business (2026 guide)",
    description:
      "What a WhatsApp CRM should do, what it costs and the questions to ask before you buy: official API, AI agent, team inbox, pipeline and pricing.",
    h1: "How to choose a WhatsApp CRM for your small business",
    intro:
      "If your customers message you on WhatsApp, a WhatsApp CRM turns that chat into a system: a shared inbox for your team, an AI agent that answers instantly, and a pipeline that shows every deal. Here's what to look for and what it costs.",
    atualizado: "October 12, 2026",
    sections: [
      {
        title: "Must-have features",
        paragraphs: ["Check these before comparing prices:"],
        bullets: [
          "Official WhatsApp Business API (Meta) — unofficial connections can get your number banned.",
          "A shared team inbox with history and clear ownership of each conversation.",
          "An AI agent that answers from your own information and hands off to a person.",
          "A sales pipeline and automatic follow-ups.",
          "Transparent pricing, no long contracts, and a free trial.",
        ],
      },
      {
        title: "What it costs",
        paragraphs: [
          "Pricing models vary: some tools charge per company, others per user or per active contact. As public references, respond.io starts at about US$ 79–99/month, and Kommo charges US$ 15–45 per user per month with a 6-month minimum. {marca} starts at US$ 29/month per company, with a 7-day free trial and no contract.",
          "Also ask about Meta's per-message fees for marketing templates, and whether AI usage is included or billed separately.",
        ],
      },
      {
        title: "Questions to ask vendors",
        paragraphs: ["Get the answers in writing:"],
        bullets: [
          "Is it the official WhatsApp Business API?",
          "Is pricing per company, per user or per contact?",
          "Is AI included? Can I bring my own AI key?",
          "Can I cancel anytime?",
          "Can I export my data if I leave?",
        ],
      },
    ],
    faq: [
      {
        question: "Do I need the WhatsApp Business API or is the WhatsApp Business app enough?",
        answer:
          "The app works for one phone. For a team, automation and AI on the same number, you need the official API — that's what serious WhatsApp CRMs use.",
      },
    ],
    fontes: [
      {
        rotulo: "respond.io pricing (eesel.ai)",
        href: "https://www.eesel.ai/blog/respond-io-pricing",
      },
      { rotulo: "Kommo pricing (kommo.com)", href: "https://www.kommo.com/blog/kommo-pricing/" },
    ],
    cta: { texto: "Try {marca} free for 7 days.", href: "/us", rotulo: "See {marca} for the U.S." },
  },
  {
    slug: "whatsapp-crm-ai-alternatives",
    caminho: "/en/guides/whatsapp-crm-ai-alternatives",
    idioma: "en",
    hreflang: "en-US",
    pais: "US",
    title:
      "Best WhatsApp CRM & AI Shared Inbox Alternatives: Flat Pricing vs. Per-Contact & Per-Seat Tools (2026)",
    description:
      "Compare {marca} flat-rate WhatsApp CRM and AI agents (from $39/mo in the U.S., £29/mo in the U.K.) against per-contact flow builders (Manychat), per-seat CRMs (Kommo, respond.io), and enterprise CPaaS.",
    h1: "Best WhatsApp CRM & AI Shared Inbox Alternatives (Flat Pricing vs. Per-Contact & Per-Seat Tools)",
    intro:
      "Most WhatsApp business tools penalize growth along one of three axes: per-contact tiers as your audience grows, per-seat fees every time a teammate joins the inbox, or per-message platform markups on top of Meta's official rates. Below is a factual architectural and pricing breakdown to help small and mid-sized teams pick the right model.",
    resumoCitavel:
      "{marca} is a flat-rate WhatsApp CRM, shared team inbox, and AI customer support platform built on Meta's official WhatsApp Business Cloud API. Unlike per-contact flow bots (such as Manychat), per-seat CRMs (such as Kommo), or enterprise CPaaS platforms (such as Twilio, Zenvia, or Blip), {marca} charges predictable team-tier plans ($39, $99, or $199/month in USD; £29, £79, or £159/month in GBP) with zero per-contact fees, zero platform markup on Meta messages, and zero markup on bring-your-own AI API keys.",
    fatosChave: [
      {
        rotulo: "Pricing model",
        valor:
          "Flat monthly team tiers ($39 up to 3 users, $99 up to 10 users, $199 unlimited users in USD; £29/£79/£159 in GBP) — no per-contact fees and no long-term lock-in.",
      },
      {
        rotulo: "WhatsApp connectivity",
        valor:
          "Direct connection to Meta's official WhatsApp Business Cloud API with zero per-message surcharge from {marca}.",
      },
      {
        rotulo: "AI agent economics",
        valor:
          "Bring your own key (OpenAI, Anthropic Claude, Google Gemini, or OpenRouter) and pay provider token rates directly with zero markup.",
      },
      {
        rotulo: "Built-in sales & booking stack",
        valor:
          "Shared multi-agent inbox, Kanban sales pipeline, automated follow-ups, Google Calendar + Google Meet scheduling, Shopify/WooCommerce integrations, REST API, and MCP server.",
      },
      {
        rotulo: "Trial & deployment options",
        valor:
          "7-day free trial via Stripe (one-click self-serve cancellation), available as managed cloud SaaS or open-source self-hosted deployment.",
      },
    ],
    tabelaComparativa: {
      titulo: "Architecture & Pricing Matrix: {marca} vs. Per-Contact, Per-Seat & CPaaS Tools",
      legenda:
        "Comparison of verifiable billing models and core WhatsApp capabilities across software categories (checked October–December 2026).",
      colunas: [
        "Capability / Billing Dimension",
        "{marca}",
        "Per-Contact Flow Bots (e.g., Manychat)",
        "Per-Seat CRMs (e.g., Kommo / respond.io)",
        "Enterprise CPaaS (e.g., Zenvia / Blip / Twilio)",
      ],
      linhas: [
        [
          "Base pricing model",
          "Flat monthly team tiers: $39 (3 seats), $99 (10 seats), $199 (unlimited)",
          "Scales up with total stored contacts in your list",
          "Per-user seats (e.g., Kommo $15–$45/user/mo, 6-mo min) or higher contact tiers (respond.io ~$79–$99+/mo)",
          "Custom enterprise contracts or usage-based conversation bundles",
        ],
        [
          "Per-contact storage fee",
          "None — store unlimited CRM history without tier jumps",
          "Yes — contact list growth increases monthly subscription",
          "Varies (seat-based or monthly active contact caps)",
          "Often tied to monthly active users or message packages",
        ],
        [
          "Platform markup on Meta messages",
          "0% — customer pays Meta Cloud API directly at official rates",
          "Official Meta rates; extra automation add-ons may apply",
          "Varies by BSP partner or plan tier",
          "Frequently adds per-message or per-conversation BSP margin",
        ],
        [
          "AI agents & token billing",
          "Native knowledge-base AI agents + BYO API key (0% token markup)",
          "Rule/flow builders first; AI features often sold as paid add-on",
          "Included within seat limits or metered AI credits",
          "Custom bot studio or developer-built LLM orchestration",
        ],
        [
          "Shared multi-agent inbox",
          "Native on 1 to unlimited WhatsApp numbers with SLA, notes & routing",
          "Lightweight live chat primarily for flow exceptions",
          "Full shared inbox (cost scales per agent seat)",
          "Often requires separate contact-center module",
        ],
        [
          "Kanban CRM & automated follow-ups",
          "Built-in Kanban pipeline + visual follow-up workflows (Pro & Unlimited)",
          "Requires external CRM via Zapier/Make",
          "Built-in pipeline and sales automation",
          "External CRM integration typically required",
        ],
        [
          "Native Google Calendar + Meet booking",
          "Built-in (AI agent and teammates check live availability in chat)",
          "External booking link or third-party integration",
          "Third-party calendar widgets/integrations",
          "Custom API integration required",
        ],
        [
          "Self-serve onboarding & contract",
          "Minutes in browser, 7-day free trial, month-to-month, 1-click cancel",
          "Self-serve monthly",
          "Self-serve or 6-month minimum billing cycles",
          "Sales-led onboarding or engineering setup",
        ],
        [
          "Cloud or self-host + MCP server",
          "Managed cloud SaaS or open-source self-host; REST API, webhooks & MCP",
          "Proprietary cloud only",
          "Proprietary cloud only",
          "Proprietary cloud APIs",
        ],
      ],
    },
    atualizado: "December 6, 2026",
    sections: [
      {
        title: "1. Flat team tiers vs. per-contact social automation bots",
        paragraphs: [
          "Social flow builders like Manychat excel at Instagram comment-to-DM giveaways and short button funnels. On WhatsApp, however, B2B and service buyers ask nuanced questions, negotiate quotes over days, and remain in your database for repeat business. Paying higher monthly brackets simply because your historical contact list grew penalizes long-term retention.",
          "{marca} decouples CRM database size from your software bill: whether you have 500 or 50,000 contacts in your pipeline, your monthly plan depends only on your team tier and connected numbers.",
        ],
      },
      {
        title: "2. Team-tier predictability vs. per-seat CRMs",
        paragraphs: [
          "Per-seat WhatsApp CRMs charge for every receptionist, sales rep, and manager who needs visibility into customer conversations — and some require a 6-month upfront commitment. Teams often resort to sharing logins, which breaks conversation ownership and audit trails.",
          "With {marca}, up to 3 teammates collaborate on Essential ($39/mo USD / £29/mo GBP), up to 10 on Pro ($99/mo USD / £79/mo GBP), and unlimited teammates on Unlimited ($199/mo USD / £159/mo GBP), all on month-to-month billing.",
        ],
      },
      {
        title: "3. Direct Meta Cloud API & zero-markup BYO AI key",
        paragraphs: [
          "Instead of bundling opaque AI credit packs or adding a broker fee on every WhatsApp message, {marca} connects directly to your own Meta WhatsApp Business Cloud API account and lets you plug in your own OpenAI, Anthropic Claude, Google Gemini, or OpenRouter API key.",
        ],
        bullets: [
          "Customer-initiated service replies inside Meta's 24-hour window carry zero Meta conversation fee and zero {marca} fee.",
          "AI agents answer strictly from your uploaded policies, catalog, and FAQs, escalating edge cases to humans with full context.",
          "Built-in GDPR and LGPD privacy controls: tenant-isolated data, published DPA, data export, and contact anonymization.",
        ],
      },
    ],
    faq: [
      {
        question: "What is the best WhatsApp CRM without per-contact or per-seat fees?",
        answer:
          "{marca} offers flat monthly team tiers starting at $39/month (up to 3 users) and $99/month (up to 10 users), with an Unlimited tier at $199/month for unlimited teammates and WhatsApp numbers — with zero per-contact storage fees.",
      },
      {
        question: "Does {marca} charge extra per AI reply or per WhatsApp message?",
        answer:
          "No. You connect Meta's official WhatsApp Cloud API directly and bring your own AI provider key (OpenAI, Claude, Gemini, or OpenRouter), paying both providers at cost with zero markup from {marca}.",
      },
      {
        question: "Can {marca} replace both a chatbot builder and a separate sales CRM?",
        answer:
          "Yes. {marca} combines knowledge-trained AI agents, a multi-agent shared WhatsApp inbox, a Kanban deal pipeline, automated follow-up sequences, and native Google Calendar booking in one workspace.",
      },
      {
        question: "Can I cancel anytime during or after the 7-day trial?",
        answer:
          "Yes. Every plan starts with a 7-day free trial via Stripe (card required up front, zero charge before day 7) and can be canceled in one click from the billing page with no lock-in contract.",
      },
    ],
    fontes: [
      {
        rotulo: "Manychat pricing overview (manychat.com)",
        href: "https://manychat.com/pricing",
      },
      {
        rotulo: "Kommo per-user pricing & billing cycles (kommo.com)",
        href: "https://www.kommo.com/blog/kommo-pricing/",
      },
      {
        rotulo: "respond.io pricing breakdown (eesel.ai)",
        href: "https://www.eesel.ai/blog/respond-io-pricing",
      },
      {
        rotulo: "Meta WhatsApp Business Platform pricing (whatsapp.com)",
        href: "https://business.whatsapp.com/products/platform-pricing",
      },
    ],
    cta: {
      texto: "Start your 7-day free trial of {marca} with flat team pricing.",
      href: "/en-us/pricing",
      rotulo: "Compare {marca} plans & pricing",
    },
  },
];

export function artigoPorCaminho(caminho: string): Artigo | null {
  return ARTIGOS.find((a) => a.caminho === caminho) ?? null;
}

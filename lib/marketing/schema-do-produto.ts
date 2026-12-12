import { DIAS_DE_TRIAL, ORDEM_DOS_PLANOS, PLANOS } from "@/lib/billing/planos";
import {
  mercadoDoPais,
  MOEDAS_SEM_CENTAVOS,
  precoNoMercado,
  type IdiomaDoSite,
  type Mercado,
} from "@/lib/mercado/paises";
import { AREA_ATENDIDA } from "@/lib/marketing/seo";

// Fora de `seo.ts` de propósito: aquele módulo é importado pelo `proxy.ts` (edge)
// e não deve arrastar a tabela de planos e mercados para cada requisição.
/**
 * O produto como software à venda, com os preços REAIS do mercado ativo (os
 * mesmos do Stripe). Sem `aggregateRating`: não há avaliações coletadas, e nota
 * inventada é motivo de ação manual do Google.
 */
export function schemaDoSoftware(
  nome: string,
  base: string,
  idioma: IdiomaDoSite = "pt-BR",
  mercadoAlvo?: Mercado,
) {
  const url = new URL("/", base).toString();
  const mercado = mercadoAlvo ?? mercadoDoPais("BR");
  const isEn = idioma === "en";
  const isEs = idioma === "es";
  const precosUrl = isEs ? new URL("/es#planos", base).toString() : new URL("/precos", base).toString();

  return {
    "@type": "SoftwareApplication",
    "@id": `${url}#software`,
    name: nome,
    url,
    applicationCategory: "BusinessApplication",
    applicationSubCategory: isEn
      ? "WhatsApp CRM and AI customer support"
      : isEs
        ? "CRM y atención por WhatsApp con IA"
        : "CRM e atendimento por WhatsApp",
    operatingSystem: "Web",
    inLanguage: idioma,
    description: isEn
      ? "Shared WhatsApp inbox with AI agents trained on your business knowledge base, seamless human handoff with full history, and a Kanban sales pipeline."
      : isEs
        ? "Bandeja compartida de WhatsApp con agentes de IA entrenados con el conocimiento de tu negocio, traspaso a tu equipo con historial y CRM en kanban."
        : "Caixa de entrada compartilhada de WhatsApp com agentes de IA treinados com a base da empresa, passagem para atendimento humano e CRM em kanban.",
    featureList: isEn
      ? [
          "Shared WhatsApp Business API inbox for multiple agents on one number",
          "AI agents trained on your company knowledge base (BYO key, zero markup)",
          "Instant AI-to-human handoff with full conversation history",
          "Kanban CRM and sales pipeline",
          "Automated follow-ups and segmented WhatsApp campaigns",
          "Google Calendar and Google Meet booking inside WhatsApp",
          "Shopify, WooCommerce and Nuvemshop integrations",
          "REST API, webhooks and Model Context Protocol (MCP)",
          "Multi-tenant isolation and LGPD/GDPR privacy controls",
        ]
      : isEs ? [
          "Bandeja compartida para varios agentes",
          "IA con la base de conocimiento de la empresa",
          "Transferencia a una persona con el historial completo",
          "CRM y seguimiento comercial",
          "Reservas en Google Calendar y Google Meet",
          "Integraciones con Shopify, WooCommerce y Nuvemshop",
        ] : [
          "Caixa de entrada compartilhada de WhatsApp com vários atendentes",
          "Agentes de IA com base de conhecimento da empresa",
          "Passagem da IA para atendimento humano com histórico",
          "CRM e funil de vendas em kanban",
          "Follow-up automático e campanhas",
          "Agendamento integrado com Google Agenda e Google Meet",
          "Integrações com Shopify, WooCommerce e Nuvemshop",
          "API, webhooks e servidor MCP",
          "Conformidade com a LGPD",
        ],
    softwareHelp: {
      "@type": "WebPage",
      url: new URL(
        isEn ? "/en/help/ai-key" : isEs ? "/es/ayuda/clave-de-ia" : "/ajuda/chave-de-ia",
        base,
      ).toString(),
    },
    publisher: { "@id": `${url}#organization` },
    areaServed: AREA_ATENDIDA,
    offers: ORDEM_DOS_PLANOS.map((id) => {
      const semCentavos = MOEDAS_SEM_CENTAVOS.has(mercado.moeda);
      const bruto = precoNoMercado(id, mercado);
      const preco = semCentavos ? bruto.toFixed(0) : (bruto / 100).toFixed(2);
      return {
        "@type": "Offer",
        name: isEn ? `${PLANOS[id].nome} Plan` : isEs ? `Plan ${PLANOS[id].nome}` : `Plano ${PLANOS[id].nome}`,
        price: preco,
        priceCurrency: mercado.moeda,
        url: precosUrl,
        availability: "https://schema.org/InStock",
        priceSpecification: {
          "@type": "UnitPriceSpecification",
          price: preco,
          priceCurrency: mercado.moeda,
          unitCode: "MON",
          referenceQuantity: { "@type": "QuantitativeValue", value: 1, unitCode: "MON" },
        },
        description: isEn
          ? `${DIAS_DE_TRIAL}-day free trial, cancel anytime in one click.`
          : isEs ? `${DIAS_DE_TRIAL} días de prueba con tarjeta y renovación automática salvo cancelación. IA y mensajes aparte.`
          : `${DIAS_DE_TRIAL} dias de teste com cartão e renovação automática salvo cancelamento. IA e mensagens à parte.`,
      };
    }),
  };
}

import type { IdiomaDoSite } from "@/lib/mercado/paises";

/**
 * A linha de vendas da Atenza: ligação e WhatsApp no mesmo número, atendidos
 * 24h pela BIA (a atendente de IA do próprio Atenza).
 *
 * Só vale no domínio oficial, como o Instagram e o Reclame Aqui de `./seo`:
 * uma instalação de revendedor não pode mostrar o número da Atenza.
 */
const TELEFONE_ATENZA = "+13155970553";
const TELEFONE_ATENZA_EXIBICAO = "+1 (315) 597-0553";

const MENSAGEM_INICIAL: Record<IdiomaDoSite, string> = {
  "pt-BR": "Oi! Vim pelo site do Atenza e quero saber mais.",
  es: "¡Hola! Vengo del sitio de Atenza y quiero saber más.",
  en: "Hi! I came from the Atenza website and want to know more.",
};

export type ContatoDaMarca = {
  readonly telefone: string;
  readonly exibicao: string;
  readonly ligar: string;
  readonly whatsapp: string;
};

function ehDominioOficial(base: string): boolean {
  return new URL(base).hostname.replace(/^www\./, "") === "atenza.online";
}

export function contatoOficial(base: string, idioma: IdiomaDoSite = "pt-BR"): ContatoDaMarca | null {
  if (!ehDominioOficial(base)) return null;
  const digitos = TELEFONE_ATENZA.replace(/\D/g, "");
  return {
    telefone: TELEFONE_ATENZA,
    exibicao: TELEFONE_ATENZA_EXIBICAO,
    ligar: `tel:${TELEFONE_ATENZA}`,
    whatsapp: `https://wa.me/${digitos}?text=${encodeURIComponent(MENSAGEM_INICIAL[idioma])}`,
  };
}

/**
 * OS MERCADOS: de que país veio, em que idioma falamos com ele, em que moeda
 * cobramos e quanto.
 *
 * ─── Por que a tabela existe ────────────────────────────────────────────────
 *
 * O produto é vendido onde o WhatsApp é o canal de venda, e isso não é o
 * Brasil sozinho: Argentina 97%, Colômbia 96%, Chile 94%, Malásia 94%, Espanha
 * 93%, Peru 92%, Itália 91%, México ~90%, Brasil 85-93%. Mostrar `R$ 197` a um
 * mexicano é pedir a ele que faça a conta e confie no resultado — e o abandono
 * de checkout por moeda estranha é medido em dois dígitos.
 *
 * ─── O que foi MEDIDO, e por que isto contraria a pesquisa ──────────────────
 *
 * A conta Stripe desta instalação é BRASILEIRA (`country: BR`,
 * `default_currency: brl`), e a leitura corrente do mercado diz que Stripe "não
 * atende" Colômbia, Chile, Peru e Argentina. Isso é verdade para ABRIR conta
 * nesses países e FALSO para COBRAR deles. Medido em 2026-09-20 nesta conta,
 * com `PaymentIntent` real criado e cancelado em seguida, uma moeda por vez:
 *
 *   brl usd mxn eur cop clp pen ars inr idr myr zar ngn gbp → todas ACEITAS.
 *
 * A única recusa foi `cop` com valor de teste pequeno demais ("Amount must
 * convert to at least 50 centavo"), que é limite de VALOR e não de moeda — com
 * o preço real ela passa. O comando que mede está em
 * `scripts/stripe-moedas.mjs`; refaça em vez de acreditar nesta lista.
 *
 * ─── O que isto NÃO resolve ─────────────────────────────────────────────────
 *
 * Duas coisas, e as duas são reais:
 *
 *  1. **Meio de pagamento local não acompanha a moeda.** Uma conta brasileira
 *     oferece cartão e boleto; ela NÃO oferece OXXO no México nem SEPA na
 *     Europa, porque método local é atrelado ao país da CONTA, não ao do
 *     cliente. No México isso deixa de fora ~30% das transações do país. A
 *     moeda local já é a maior parte do ganho; o método local exige entidade
 *     legal lá, e isso é outra decisão.
 *  2. **Liquidação é em BRL, com conversão.** Todo recebimento fora do BRL
 *     paga FX da Stripe. Os preços abaixo já nascem com essa margem embutida —
 *     não são a conversão do preço brasileiro pela cotação do dia.
 *
 * ─── Por que o preço NÃO é conversão de câmbio ──────────────────────────────
 *
 * Porque o concorrente de cada país não cobra em reais convertidos, e é contra
 * ele que o comprador compara. O piso de cada linha é o que o mercado local já
 * paga hoje, medido: Poli R$ 849,90 e Huggy R$ 989 no Brasil; Leadsales US$ 84
 * e Callbell US$ 15/agente no México; Wati ₹ 2.199 e Interakt ₹ 999 na Índia;
 * Qontak Rp 750.000 na Indonésia; Trengo € 349 e Callbell € 14/agente na
 * Europa. Converter o preço brasileiro produziria, em quase todo destino, um
 * número abaixo do mais barato da praça — que não é agressivo, é suspeito.
 *
 * ─── O ladrilho de idiomas ──────────────────────────────────────────────────
 *
 * O produto fala pt-BR e es (`lib/i18n/idiomas.ts`), e o SITE público ganha en
 * como terceira coluna. Não existe linha aqui para país cujo idioma não
 * servimos com tradução humana: Indonésia e Índia recebem o site em INGLÊS, de
 * propósito, porque um site traduzido por máquina em bahasa é pior do que um
 * site em inglês — e o comprador dos dois mercados lê inglês de trabalho.
 * Prometer o que não se entrega é o modo de falha caro aqui.
 */

import type { PlanoId } from "@/lib/billing/planos";
import { IDIOMA_PADRAO, type Idioma } from "@/lib/i18n/idiomas";

/**
 * Os idiomas do SITE público — superconjunto dos do produto.
 *
 * `IDIOMAS` (o do produto) não ganha `en` de propósito: o guarda de i18n
 * (`tests/unit/i18n-espanhol-cobre-a-tela.test.ts`) cobra coluna para TODO
 * idioma servido, e isso passaria a exigir inglês nas ~2.000 strings de tela
 * do app. A página de vendas tem uma ordem de grandeza menos texto, e é ela
 * que um estrangeiro vê antes de decidir.
 */
export const IDIOMAS_DO_SITE = ["pt-BR", "es", "en"] as const;
export type IdiomaDoSite = (typeof IDIOMAS_DO_SITE)[number];

export function ehIdiomaDoSite(valor: string): valor is IdiomaDoSite {
  return (IDIOMAS_DO_SITE as readonly string[]).includes(valor);
}

/** ISO-4217 em maiúsculas, como a doutrina de API exige. */
export const TODAS_MOEDAS = [
  "BRL",
  "USD",
  "GBP",
  "MXN",
  "EUR",
  "COP",
  "CLP",
  "PEN",
  "ARS",
  "INR",
  "IDR",
  "MYR",
  "ZAR",
] as const;

export type Moeda = (typeof TODAS_MOEDAS)[number];

/**
 * Moedas sem centavos NO STRIPE: o `unit_amount` é a unidade inteira.
 *
 * Errar isto não dá erro — dá cobrança 100× maior ou 100× menor, aceita em
 * silêncio. CLP é a única da nossa lista; COP e IDR PARECEM não ter centavos
 * no uso diário e têm duas casas no Stripe, que é exatamente onde a intuição
 * erra.
 */
export const MOEDAS_SEM_CENTAVOS: ReadonlySet<Moeda> = new Set<Moeda>(["CLP"]);

export interface Mercado {
  /** ISO-3166-1 alfa-2, como o cabeçalho de geolocalização da borda entrega. */
  readonly pais: string;
  readonly nome: string;
  readonly moeda: Moeda;
  readonly idioma: IdiomaDoSite;
  /**
   * Preço mensal por plano, na unidade MENOR da moeda (`unit_amount` do
   * Stripe). Em CLP é o peso inteiro — ver `MOEDAS_SEM_CENTAVOS`.
   */
  readonly precos: Readonly<Record<PlanoId, number>>;
  /** O `locale` do `Intl.NumberFormat`. Separador e posição do símbolo são dele. */
  readonly locale: string;
}

/**
 * A régua de preço, em três degraus e uma razão fixa (1 : 2,5 : 5).
 *
 * A razão é a mesma em todo mercado de propósito: um cliente que compara duas
 * páginas em idiomas diferentes — e eles comparam — vê a MESMA oferta, não uma
 * negociação. O que muda entre linhas é o nível, não a forma.
 */
export const MERCADOS: readonly Mercado[] = [
  {
    // 07/10/2026: R$ 97 / 197 / 397. Estes valores TÊM de bater com os
    // `price_` do Stripe em STRIPE_PRICE_*.
    // 11/12/2026: o Atenza passa a atender SÓ Brasil (em reais) e América
    // Latina (em dólar). Europa, Estados Unidos, Reino Unido e Ásia saíram;
    // quem é dos EUA, Reino Unido, Canadá, Austrália e Nova Zelândia é público
    // do Contractor AI Receptionist, outro produto.
    pais: "BR",
    nome: "Brasil",
    moeda: "BRL",
    idioma: "pt-BR",
    locale: "pt-BR",
    precos: { essencial: 9700, pro: 19700, ilimitado: 39700 },
  },
  // América Latina: tudo em DÓLAR, US$ 39 / 99 / 199, os preços USD ativos na
  // Stripe. Uma só régua para os cinco países, que é o que a decisão de
  // 11/12/2026 pediu, e uma moeda que o comprador de software já reconhece.
  {
    pais: "MX",
    nome: "México",
    moeda: "USD",
    idioma: "es",
    locale: "es-MX",
    precos: { essencial: 3900, pro: 9900, ilimitado: 19900 },
  },
  {
    pais: "CO",
    nome: "Colômbia",
    moeda: "USD",
    idioma: "es",
    locale: "es-CO",
    precos: { essencial: 3900, pro: 9900, ilimitado: 19900 },
  },
  {
    pais: "CL",
    nome: "Chile",
    moeda: "USD",
    idioma: "es",
    locale: "es-CL",
    precos: { essencial: 3900, pro: 9900, ilimitado: 19900 },
  },
  {
    pais: "PE",
    nome: "Peru",
    moeda: "USD",
    idioma: "es",
    locale: "es-PE",
    precos: { essencial: 3900, pro: 9900, ilimitado: 19900 },
  },
  {
    pais: "AR",
    nome: "Argentina",
    moeda: "USD",
    idioma: "es",
    locale: "es-AR",
    precos: { essencial: 3900, pro: 9900, ilimitado: 19900 },
  },
];

/** Os países que o Atenza atende: Brasil e os cinco da América Latina. */
export const PAISES_ATENDIDOS: ReadonlySet<string> = new Set(MERCADOS.map((m) => m.pais));

/**
 * O visitante vem de um país que o Atenza NÃO atende?
 *
 * Só responde `true` quando o país é conhecido: sem cabeçalho de geolocalização
 * (rodando local, proxy sem o cabeçalho) ninguém é barrado.
 */
export function paisForaDaArea(pais: string | null | undefined): boolean {
  const chave = (pais ?? "").trim().toUpperCase();
  if (chave.length !== 2 || chave === "XX" || chave === "T1") return false;
  return !PAISES_ATENDIDOS.has(chave);
}

/**
 * O que serve quem não está na tabela: dólar e inglês.
 *
 * NÃO é o Brasil. Um visitante da Alemanha vendo `R$` conclui que o produto
 * não é para ele — e conclui certo, porque nem cobrar poderíamos em euro sem
 * a linha. Dólar e inglês é a moeda e o idioma que todo mercado de software
 * reconhece como "internacional", e é honesto sobre o que entregamos.
 */
export const MERCADO_INTERNACIONAL: Mercado = {
  pais: "",
  nome: "Internacional",
  moeda: "USD",
  idioma: "en",
  locale: "en-US",
  precos: { essencial: 3900, pro: 9900, ilimitado: 19900 },
};

/** O mercado de casa — o que a instalação usa quando não há de onde deduzir. */
export const MERCADO_PADRAO: Mercado =
  MERCADOS.find((m) => m.pais === "BR") ?? MERCADO_INTERNACIONAL;

const POR_PAIS: ReadonlyMap<string, Mercado> = new Map(MERCADOS.map((m) => [m.pais, m]));

/**
 * O mercado de um país, ou o internacional.
 *
 * NUNCA lança e NUNCA devolve `null`: quem chama é o componente de servidor da
 * página de vendas, e uma exceção aqui é a primeira tela do produto em branco.
 * País desconhecido, vazio ou malformado cai no internacional, que é uma
 * resposta boa — não um erro disfarçado.
 */
export function mercadoDoPais(pais: string | null | undefined): Mercado {
  const chave = (pais ?? "").trim().toUpperCase();
  if (chave.length !== 2) return MERCADO_INTERNACIONAL;
  return POR_PAIS.get(chave) ?? MERCADO_INTERNACIONAL;
}

/** O preço de um plano naquele mercado, na unidade menor da moeda. */
export function precoNoMercado(plano: PlanoId, mercado: Mercado): number {
  return mercado.precos[plano];
}

/**
 * O preço escrito como a pessoa daquele país o escreveria.
 *
 * Sem centavos na tela em nenhum mercado: os preços são todos redondos, e
 * `R$ 197,00` só acrescenta ruído. `Intl` com o `locale` da linha resolve
 * separador, símbolo e posição — `1.299 MXN` e `$1,299.00` são a mesma quantia
 * e só a primeira parece um preço para quem mora lá.
 */
export function precoLegivelNoMercado(plano: PlanoId, mercado: Mercado): string {
  const bruto = precoNoMercado(plano, mercado);
  const valor = MOEDAS_SEM_CENTAVOS.has(mercado.moeda) ? bruto : bruto / 100;
  return new Intl.NumberFormat(mercado.locale, {
    style: "currency",
    currency: mercado.moeda,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(valor);
}

/**
 * O idioma do produto correspondente ao do site.
 * O app agora serve os três idiomas completos (`pt-BR`, `es`, `en`).
 */
export function idiomaDoProduto(doSite: IdiomaDoSite): Idioma {
  return doSite;
}

/** O `IDIOMA_PADRAO` do produto, como idioma de site — para quem não negociou nada. */
export const IDIOMA_DO_SITE_PADRAO: IdiomaDoSite = IDIOMA_PADRAO;

export function moedasCobraveis(): ReadonlySet<Moeda> {
  const extras = (process.env.STRIPE_MOEDAS ?? "")
    .split(",")
    .map((m) => m.trim().toUpperCase())
    .filter((m): m is Moeda => (TODAS_MOEDAS as readonly string[]).includes(m));
  // Auto-detecta moedas configuradas via STRIPE_PRICE_<PLANO>_<MOEDA>, STRIPE_PRICES_POR_MOEDA ou catálogo live oficial da Atenza.
  const configuradasPorPreco: Moeda[] = [];
  let chavesJson: string[] = [];
  const brutoJson = (process.env.STRIPE_PRICES_POR_MOEDA ?? "").trim();
  if (brutoJson) {
    try {
      const parsed = JSON.parse(brutoJson) as unknown;
      if (typeof parsed === "object" && parsed !== null) {
        chavesJson = Object.keys(parsed);
      }
    } catch {
      chavesJson = [];
    }
  }
  const ehCatalogoAtenzaLive =
    (process.env.STRIPE_PRICE_ESSENCIAL ?? "").trim() === "price_1UHqM8G3HxcyUpFWDj4Wv7pW" ||
    ["price_1UHqM9G3HxcyUpFWgj7aIi7x", "price_1UNws5G3HxcyUpFWGps8QLST"].includes(
      (process.env.STRIPE_PRICE_PRO ?? "").trim(),
    ) ||
    ["price_1UHqMBG3HxcyUpFWH3Aa7k1a", "price_1UNwvvG3HxcyUpFWfZi5t9Dv"].includes(
      (process.env.STRIPE_PRICE_ILIMITADO ?? "").trim(),
    );

  for (const moeda of TODAS_MOEDAS) {
    if (moeda === "BRL") continue;
    if (
      ehCatalogoAtenzaLive ||
      chavesJson.includes(moeda) ||
      (process.env[`STRIPE_PRICE_ESSENCIAL_${moeda}`] ?? "").trim() ||
      (process.env[`STRIPE_PRICE_PRO_${moeda}`] ?? "").trim() ||
      (process.env[`STRIPE_PRICE_ILIMITADO_${moeda}`] ?? "").trim()
    ) {
      configuradasPorPreco.push(moeda);
    }
  }
  return new Set<Moeda>(["BRL", ...extras, ...configuradasPorPreco]);
}

export function precoParaQuemCompara(plano: PlanoId, mercado: Mercado, locale: string): string {
  const bruto = precoNoMercado(plano, mercado);
  const valor = MOEDAS_SEM_CENTAVOS.has(mercado.moeda) ? bruto : bruto / 100;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: mercado.moeda,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(valor);
}

/**
 * Embedding do RAG — indexação e busca, o mesmo modelo dos dois lados.
 *
 * A chave vem de `lib/ai/embeddings/chave.ts`, que resolve pela organização:
 * binding do ponto → credencial OpenAI da org → gateway da instalação →
 * OpenRouter da instalação → chave da instalação. Até a 0181 este arquivo lia SÓ `process.env`, e o efeito era o
 * pior possível para quem instala: cadastrar a chave da OpenAI pela tela não
 * habilitava a base de conhecimento, enquanto duas telas do produto prometiam
 * que sim.
 */

import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { embed, embedMany, type EmbeddingModel } from "ai";

import {
  DIMENSOES_DO_EMBEDDING,
  MODELO_DE_EMBEDDING,
  MODELO_DE_EMBEDDING_GEMINI,
  resolverChaveDeEmbedding,
  type ChaveDeEmbedding,
  type PontoDeEmbedding,
} from "@/lib/ai/embeddings/chave";
import { gatewayHeaders, type ModelId } from "@/lib/ai/gateway";

export interface EmbedOptions {
  organizationId: string;
  /**
   * Qual ponto de IA está chamando. Muda apenas de QUAL binding a chave sai —
   * o modelo é o mesmo por contrato, e divergir quebraria o recall em silêncio.
   */
  ponto?: PontoDeEmbedding;
  /**
   * Chave já resolvida. Existe para o indexador resolver UMA vez e embedar N
   * chunks: sem isto, indexar um documento de 200 trechos decifraria a
   * credencial 200 vezes.
   */
  chave?: ChaveDeEmbedding;
  model?: ModelId;
}

export interface EmbedResult {
  embedding: number[];
  promptTokens: number;
  model: string;
}

/** Falta de chave é um ESTADO do tenant, não um acidente: tipo próprio para quem
 *  chama poder mostrar a tela certa em vez de repetir um erro genérico. */
export class SemChaveDeEmbeddingError extends Error {
  readonly code = "embedding_sem_chave";
  constructor(readonly organizationId: string) {
    super(
      "Esta organização não tem chave da OpenAI para indexar nem consultar o material. " +
        "Cadastre uma em Credenciais, ou defina OPENAI_API_KEY (ou OPENROUTER_API_KEY) na instalação.",
    );
    this.name = "SemChaveDeEmbeddingError";
  }
}

/** O modelo do SDK + as opções que acompanham a chave resolvida. */
function montarModelo(
  chave: ChaveDeEmbedding,
  ponto: PontoDeEmbedding,
  pedido?: ModelId,
): { modelo: EmbeddingModel | string; modelId: string; providerOptions?: Record<string, Record<string, string | number>> } {
  if (chave.modelo === MODELO_DE_EMBEDDING_GEMINI) {
    return {
      modelo: createGoogleGenerativeAI({ apiKey: chave.apiKey ?? "" }).embeddingModel(
        MODELO_DE_EMBEDDING_GEMINI.replace(/^google\//, ""),
      ),
      modelId: MODELO_DE_EMBEDDING_GEMINI,
      providerOptions: {
        google: {
          outputDimensionality: DIMENSOES_DO_EMBEDDING,
          // O Gemini calcula pergunta e documento em lados diferentes do mesmo
          // espaço — usar o lado certo é o que separa "achou" de "quase".
          taskType: ponto === "embedding_consultar" ? "RETRIEVAL_QUERY" : "RETRIEVAL_DOCUMENT",
        },
      },
    };
  }
  const modelId = String(pedido ?? chave.modelo ?? MODELO_DE_EMBEDDING);
  return {
    modelo: chave.viaGateway
      ? modelId
      : createOpenAI({
          apiKey: chave.apiKey ?? "",
          ...(chave.baseUrl ? { baseURL: chave.baseUrl } : {}),
        }).textEmbeddingModel(modelId.replace(/^openai\//, "")),
    modelId,
  };
}

function conferirDimensao(vetor: number[], modelId: string): void {
  if (vetor.length !== DIMENSOES_DO_EMBEDDING) {
    throw new Error(
      `embedding com ${vetor.length} dimensões, esperado ${DIMENSOES_DO_EMBEDDING} ` +
        `(pin de contrato ${modelId}) — recall quebraria em silêncio`,
    );
  }
}

function tokensDoUso(usage: unknown): number {
  const u = usage as { tokens?: number; promptTokens?: number } | undefined;
  return u?.tokens ?? u?.promptTokens ?? 0;
}

export async function embedText(
  content: string,
  opts: EmbedOptions,
): Promise<EmbedResult> {
  const ponto = opts.ponto ?? "embedding_indexar";
  const chave = opts.chave ?? (await resolverChaveDeEmbedding(opts.organizationId, ponto));
  if (!chave) {
    throw new SemChaveDeEmbeddingError(opts.organizationId);
  }

  const { modelo, modelId, providerOptions } = montarModelo(chave, ponto, opts.model);
  const result = await embed({
    model: modelo,
    value: content,
    ...(providerOptions ? { providerOptions } : {}),
    headers: chave.viaGateway
      ? gatewayHeaders({ organizationId: opts.organizationId })
      : undefined,
  });

  conferirDimensao(result.embedding, modelId);
  return { embedding: result.embedding, promptTokens: tokensDoUso(result.usage), model: modelId };
}

/**
 * Vários trechos de uma vez — o caminho da indexação.
 *
 * Um site de 40 páginas vira ~150 trechos. Um a um, isso são 150 chamadas, e a
 * cota por minuto do provedor acaba no meio: a versão falhava pela metade. Em
 * lote são 3 chamadas; e quando o provedor pede calma (429) a gente espera e
 * tenta de novo em vez de desistir do site inteiro.
 */
export async function embedTexts(
  contents: string[],
  opts: EmbedOptions & { tamanhoDoLote?: number; dormir?: (ms: number) => Promise<void> },
): Promise<{ embeddings: number[][]; promptTokens: number; model: string }> {
  const ponto = opts.ponto ?? "embedding_indexar";
  const chave = opts.chave ?? (await resolverChaveDeEmbedding(opts.organizationId, ponto));
  if (!chave) {
    throw new SemChaveDeEmbeddingError(opts.organizationId);
  }
  const { modelo, modelId, providerOptions } = montarModelo(chave, ponto, opts.model);
  const lote = Math.max(1, Math.min(opts.tamanhoDoLote ?? 50, 100));
  const dormir = opts.dormir ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));

  const embeddings: number[][] = [];
  let promptTokens = 0;
  for (let i = 0; i < contents.length; i += lote) {
    const fatia = contents.slice(i, i + lote);
    for (let tentativa = 1; ; tentativa++) {
      try {
        const r = await embedMany({
          model: modelo,
          values: fatia,
          maxRetries: 1,
          ...(providerOptions ? { providerOptions } : {}),
          headers: chave.viaGateway
            ? gatewayHeaders({ organizationId: opts.organizationId })
            : undefined,
        });
        for (const v of r.embeddings) conferirDimensao(v, modelId);
        embeddings.push(...r.embeddings);
        promptTokens += tokensDoUso(r.usage);
        break;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const cota = /429|quota|rate|resource.?exhausted|too many/i.test(msg);
        if (!cota || tentativa >= 5) throw err;
        await dormir(15_000 * tentativa);
      }
    }
  }
  return { embeddings, promptTokens, model: modelId };
}

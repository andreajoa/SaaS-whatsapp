/**
 * DE ONDE VEM A CHAVE QUE INDEXA E CONSULTA O SEU MATERIAL.
 *
 * ## O defeito que este arquivo existe para acabar
 *
 * `lib/ai/embed.ts` lia `AI_GATEWAY_API_KEY`/`OPENAI_API_KEY` do `process.env` e
 * mais nada. Ou seja: **cadastrar a chave da OpenAI pela tela não habilitava a
 * base de conhecimento.** Só editar o `.env` da instalação habilitava.
 *
 * Isso é pior do que parece, porque o produto PROMETE o contrário em dois
 * lugares que a pessoa lê antes de tentar:
 *
 *  - `lib/ai/pontos/provedores.ts` descreve a OpenAI como *"necessário para
 *    transcrever áudio e **para indexar o seu material**"*;
 *  - o painel `/app/ai/providers` lista `embedding_indexar` e
 *    `embedding_consultar` entre os pontos de IA da organização.
 *
 * Tela que oferece e motor que ignora é o anti-pattern que este repo mais
 * persegue. E o desfecho era mudo: sem chave o worker devolvia
 * `skipped: openai_key_missing`, o drain tratava `skipped` como sucesso, e a
 * linha da fonte continuava dizendo `status='ready'` para sempre.
 *
 * ## A escada, do mais específico ao mais genérico
 *
 *  1. **Binding do ponto** (`ai_purpose_bindings`) — a escolha explícita feita
 *     no painel de provedores. É a superfície que o operador enxerga, então ela
 *     vence.
 *  2. **Credencial OpenAI da organização** (`ai_provider_credentials`, ativa e
 *     validada). É o degrau que faz "cadastrei a chave na tela e funcionou"
 *     virar verdade sem exigir que ninguém entenda o que é um binding.
 *  3. **Gateway da Vercel** (`AI_GATEWAY_API_KEY`) — quando a instalação roteia
 *     tudo por ele.
 *  3b. **OpenRouter da instalação** (`OPENROUTER_API_KEY`) — o mesmo modelo, pela
 *     API compatível com a da OpenAI.
 *  4. **Chave da instalação** (`OPENAI_API_KEY`) — o que o `install.sh` pede.
 *  5. Nada. E "nada" é uma resposta legítima que o chamador precisa saber
 *     mostrar, não um erro para engolir.
 *
 * A decisão devolve a ORIGEM junto com a chave. Não é enfeite: é o que permite
 * a tela responder *"está usando a chave X **porque**…"* em vez de deixar o dono
 * do negócio adivinhando por que a indexação não anda.
 *
 * ## O modelo NÃO é escolha
 *
 * `text-embedding-3-small`, 1536 dimensões, dos dois lados. Indexação e busca
 * são coordenadas de um mesmo mapa: trocar só um lado não dá erro nenhum — o
 * agente simplesmente para de achar o seu conteúdo. É por isso que o binding
 * aqui governa a CHAVE e não o MODELO, e por isso que a versão de índice grava
 * com que modelo foi calculada (`ai_knowledge_versions.embedding_model`).
 */
import { byteaToBuffer, decryptKey } from "@/lib/crypto/aes_gcm";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";

/** Os dois pontos de IA que consomem embedding (`lib/ai/pontos/registro.ts`). */
export type PontoDeEmbedding = "embedding_indexar" | "embedding_consultar";

/** Pin de contrato: o mesmo modelo dos dois lados, com a mesma dimensão. */
export const MODELO_DE_EMBEDDING = "openai/text-embedding-3-small";
export const DIMENSOES_DO_EMBEDDING = 1536;

/**
 * O modelo que a PRÓPRIA instalação oferece quando ninguém cadastrou chave.
 *
 * O dono do negócio não deveria precisar saber o que é "chave de embedding"
 * para a IA ler o site dele. Com `GOOGLE_GENERATIVE_AI_API_KEY` na instalação
 * (a mesma que já move o atendente), o acervo é preparado com o Gemini, pedido
 * em 1536 dimensões para caber na coluna `vector(1536)` sem migration.
 *
 * Indexar com um modelo e consultar com outro não dá erro — só para de achar.
 * Por isso cada versão grava o seu `embedding_model` e a busca filtra pelo
 * modelo com que a PERGUNTA foi calculada (ver `EmbedResult.model`).
 */
export const MODELO_DE_EMBEDDING_GEMINI = "google/gemini-embedding-001";

/**
 * O limiar calibrado (0.40) foi medido no `text-embedding-3-small`. O Gemini
 * espalha as similaridades numa faixa mais alta e mais estreita — medido em
 * 11/12/2026 com um FAQ em português: paráfrases relevantes 0.74–0.78, assunto
 * nenhum ("capital da França", "conta uma piada") 0.59. O corte fica no vão.
 */
export function limiarParaOModelo(limiar: number, modelo: string): number {
  if (modelo !== MODELO_DE_EMBEDDING_GEMINI) return limiar;
  // 0.40 (o padrão) vira 0.68; quem subiu o rigor do agente sobe junto, na
  // metade da inclinação, sem passar de 0.95.
  return Math.min(0.95, Math.max(0.6, 0.68 + (limiar - 0.4) * 0.5));
}

export type OrigemDaChave =
  | "binding_do_ponto"
  | "credencial_da_organizacao"
  | "gemini_da_instalacao"
  | "gateway_da_instalacao"
  | "openrouter_da_instalacao"
  | "chave_da_instalacao";

export const EXPLICACAO_DA_ORIGEM: Record<OrigemDaChave, string> = {
  binding_do_ponto: "Escolhida por você no painel de Provedores.",
  credencial_da_organizacao: "Usando a chave OpenAI cadastrada em Credenciais.",
  gemini_da_instalacao: "Usando a IA do Atenza. Você não precisa cadastrar chave nenhuma.",
  gateway_da_instalacao: "Usando o gateway de IA configurado nesta instalação.",
  openrouter_da_instalacao: "Usando a chave da OpenRouter configurada nesta instalação.",
  chave_da_instalacao: "Usando a chave que veio na instalação.",
};

/** Endpoint OpenAI-compatível da OpenRouter — o mesmo default de `OPENROUTER_BASE_URL`. */
const OPENROUTER_BASE_URL_PADRAO = "https://openrouter.ai/api/v1";

export interface ChaveDeEmbedding {
  /** Plaintext. Vive só no escopo de quem chamou — nunca logada nem persistida. */
  apiKey: string | null;
  /** `null` = falar direto com a OpenAI. */
  baseUrl: string | null;
  /** Quando true, a chamada vai pelo gateway (o SDK lê a chave do process.env). */
  viaGateway: boolean;
  /** Com que modelo esta chave calcula o vetor — vai gravado na versão. */
  modelo: string;
  origem: OrigemDaChave;
  /** Rótulo da credencial, quando houver — a tela mostra qual chave está valendo. */
  rotulo: string | null;
  /** Incoerências que não impedem a chamada mas alguém precisa ver. */
  avisos: string[];
}

/**
 * Resolve a chave de embedding da organização, ou `null` quando não há nenhuma.
 *
 * `organizationId` é obrigatório: um resolvedor que aceitasse organização
 * opcional acabaria chamado sem ela justamente no caminho que mais importa,
 * aplicando a configuração de ninguém.
 */
export async function resolverChaveDeEmbedding(
  organizationId: string,
  ponto: PontoDeEmbedding = "embedding_indexar",
): Promise<ChaveDeEmbedding | null> {
  const avisos: string[] = [];

  // 1 · A escolha explícita do painel.
  const binding = await lerBindingDeEmbedding(ponto, organizationId);
  if (binding?.credential_id) {
    const credencial = await decifrarCredencial(binding.credential_id, organizationId);
    if (credencial) {
      if (binding.model_id && !/embed/i.test(binding.model_id)) {
        // Falha ABERTA na informação: a chamada segue com o modelo do contrato,
        // e quem configurou fica sabendo que o campo dele não é obedecido.
        avisos.push(
          `O painel aponta "${binding.model_id}" para este ponto, mas o modelo de embedding é fixo ` +
            `(${MODELO_DE_EMBEDDING}) — trocá-lo exigiria reindexar todo o material de uma vez.`,
        );
      }
      return {
        apiKey: credencial.apiKey,
        baseUrl: binding.base_url,
        viaGateway: false,
        modelo: MODELO_DE_EMBEDDING,
        origem: "binding_do_ponto",
        rotulo: credencial.rotulo,
        avisos,
      };
    }
    avisos.push(
      "A chave escolhida no painel de Provedores para este ponto não está utilizável " +
        "(desativada, apagada ou ainda não validada). Seguindo com a próxima chave disponível.",
    );
  }

  // 2 · A credencial OpenAI da organização, sem exigir binding nenhum.
  const daOrg = await credencialOpenAiDaOrganizacao(organizationId);
  if (daOrg) {
    if (daOrg.quantas > 1) {
      avisos.push(
        `Esta organização tem ${daOrg.quantas} chaves OpenAI cadastradas e nenhuma escolhida para ` +
          `a base de conhecimento. Usando "${daOrg.rotulo}" — escolha uma em Provedores para não depender disso.`,
      );
    }
    return {
      apiKey: daOrg.apiKey,
      baseUrl: null,
      viaGateway: false,
      modelo: MODELO_DE_EMBEDDING,
      origem: "credencial_da_organizacao",
      rotulo: daOrg.rotulo,
      avisos,
    };
  }

  // 3 · O gateway da instalação. A chave não sai daqui: o SDK a lê do process.env.
  if (env.GOOGLE_GENERATIVE_AI_API_KEY) {
    return {
      apiKey: env.GOOGLE_GENERATIVE_AI_API_KEY,
      baseUrl: null,
      viaGateway: false,
      modelo: MODELO_DE_EMBEDDING_GEMINI,
      origem: "gemini_da_instalacao",
      rotulo: null,
      avisos,
    };
  }

  if (env.AI_GATEWAY_API_KEY) {
    return {
      apiKey: null,
      baseUrl: env.AI_GATEWAY_BASE_URL || null,
      viaGateway: true,
      modelo: MODELO_DE_EMBEDDING,
      origem: "gateway_da_instalacao",
      rotulo: null,
      avisos,
    };
  }

  // 3b · A OpenRouter da instalação. Ela serve o MESMO modelo
  // (`text-embedding-3-small`, 1536 dimensões) pela API compatível com a da
  // OpenAI — medido em 2026-09-22 —, então os vetores saem no mesmo mapa que o
  // resto do acervo. Sem este degrau, a instalação que escolheu só a OpenRouter
  // oferecia a base de conhecimento na tela e nunca indexava nada.
  if (env.OPENROUTER_API_KEY) {
    return {
      apiKey: env.OPENROUTER_API_KEY,
      baseUrl: env.OPENROUTER_BASE_URL || OPENROUTER_BASE_URL_PADRAO,
      viaGateway: false,
      modelo: MODELO_DE_EMBEDDING,
      origem: "openrouter_da_instalacao",
      rotulo: null,
      avisos,
    };
  }

  // 4 · A chave que o install.sh pediu.
  if (env.OPENAI_API_KEY) {
    return {
      apiKey: env.OPENAI_API_KEY,
      baseUrl: null,
      viaGateway: false,
      modelo: MODELO_DE_EMBEDDING,
      origem: "chave_da_instalacao",
      rotulo: null,
      avisos,
    };
  }

  return null;
}

/**
 * Existe chave utilizável para esta organização?
 *
 * Substitui `isEmbeddingProviderConfigured()`, cuja assinatura SEM organização
 * é a raiz do defeito: ela respondia "não" para toda organização que tivesse
 * cadastrado a chave pela tela.
 */
export async function temChaveDeEmbedding(organizationId: string): Promise<boolean> {
  return (await resolverChaveDeEmbedding(organizationId)) !== null;
}

// ---------------------------------------------------------------------------
// Leitura do banco — admin client, filtro de organização SEMPRE programático
// (o service role bypassa RLS; CLAUDE.md, anti-pattern 10).
// ---------------------------------------------------------------------------

interface LinhaDeBinding {
  credential_id: string | null;
  model_id: string;
  base_url: string | null;
}

async function lerBindingDeEmbedding(
  ponto: PontoDeEmbedding,
  organizationId: string,
): Promise<LinhaDeBinding | null> {
  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from("ai_purpose_bindings")
      .select("credential_id, model_id, base_url")
      .eq("organization_id", organizationId)
      .eq("purpose", ponto)
      .eq("is_enabled", true)
      .maybeSingle();
    return (data as LinhaDeBinding | null) ?? null;
  } catch (err) {
    // Tabela ausente (clone sem o baseline aplicado) não pode derrubar a
    // indexação — mas também não pode passar em silêncio.
    logger.warn("[embedding] não consegui ler o binding do ponto", {
      organization_id: organizationId,
      purpose: ponto,
      motivo: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

async function decifrarCredencial(
  credentialId: string,
  organizationId: string,
): Promise<{ apiKey: string; rotulo: string } | null> {
  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from("ai_provider_credentials")
      .select("label, api_key_encrypted, api_key_iv, api_key_tag")
      .eq("id", credentialId)
      .eq("organization_id", organizationId)
      .eq("is_active", true)
      .not("validated_at", "is", null)
      .maybeSingle();
    if (!data) return null;
    return {
      apiKey: decryptKey({
        ciphertext: byteaToBuffer(data.api_key_encrypted),
        iv: byteaToBuffer(data.api_key_iv),
        tag: byteaToBuffer(data.api_key_tag),
      }),
      rotulo: String((data as { label?: string }).label ?? ""),
    };
  } catch {
    // Sem detalhe no log: qualquer eco aqui corre o risco de carregar material
    // da credencial.
    return null;
  }
}

/**
 * A credencial OpenAI ativa e validada da organização.
 *
 * Desempate DETERMINÍSTICO pela mais antiga: com duas chaves e nenhuma escolha,
 * "a mais recente" faria o comportamento mudar sozinho no dia em que alguém
 * cadastrasse outra. A tela evita o caso oferecendo a escolha; aqui o que
 * importa é não variar.
 */
async function credencialOpenAiDaOrganizacao(
  organizationId: string,
): Promise<{ apiKey: string; rotulo: string; quantas: number } | null> {
  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from("ai_provider_credentials")
      .select("id, label, api_key_encrypted, api_key_iv, api_key_tag")
      .eq("organization_id", organizationId)
      .eq("provider", "openai")
      .eq("is_active", true)
      .not("validated_at", "is", null)
      .order("created_at", { ascending: true });

    const linhas = (data ?? []) as Array<{
      id: string;
      label: string;
      api_key_encrypted: unknown;
      api_key_iv: unknown;
      api_key_tag: unknown;
    }>;
    const primeira = linhas[0];
    if (!primeira) return null;

    return {
      apiKey: decryptKey({
        ciphertext: byteaToBuffer(primeira.api_key_encrypted),
        iv: byteaToBuffer(primeira.api_key_iv),
        tag: byteaToBuffer(primeira.api_key_tag),
      }),
      rotulo: primeira.label,
      quantas: linhas.length,
    };
  } catch {
    return null;
  }
}

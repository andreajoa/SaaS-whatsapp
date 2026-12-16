/**
 * Ponte com o MOTOR DE VOZ — o serviço que atende as ligações com IA.
 *
 * O Atenza não fala com a operadora de telefonia: quem guarda a chave da
 * operadora (Telnyx) e atende a chamada é o motor de voz. Daqui só saem
 * pedidos para ele — quais números existem num DDD, o cadastro com os
 * documentos do próprio cliente, o estado do pedido, o conhecimento que a IA
 * usa na ligação e o cancelamento.
 *
 * Autenticação: `Bearer INTERNAL_CRON_SECRET` (o mesmo segredo que o motor usa
 * para nos devolver cada ligação em `/api/v1/webhooks/ligacao-ia`).
 * Sem `VOZ_IA_URL` a instalação não oferece ligações — a tela some, nada quebra.
 */
import { env } from "@/lib/env";

export function motorDeVozConfigurado(): boolean {
  return Boolean(process.env.VOZ_IA_URL?.trim() && (env.INTERNAL_CRON_SECRET || env.INTERNAL_SECRET));
}

function base(): { url: string; segredo: string } {
  const url = process.env.VOZ_IA_URL?.trim().replace(/\/$/, "");
  const segredo = env.INTERNAL_CRON_SECRET || env.INTERNAL_SECRET;
  if (!url || !segredo) throw new Error("motor de voz não configurado nesta instalação");
  return { url, segredo };
}

interface RespostaDoMotor {
  ok: boolean;
  erro?: string;
  [k: string]: unknown;
}

async function chamar(caminho: string, init: RequestInit = {}): Promise<RespostaDoMotor> {
  const { url, segredo } = base();
  const res = await fetch(`${url}/api/internal/atenza/telefone/${caminho}`, {
    ...init,
    headers: { authorization: `Bearer ${segredo}`, ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(60_000),
    cache: "no-store",
  });
  const j = (await res.json().catch(() => null)) as RespostaDoMotor | null;
  return j ?? { ok: false, erro: `motor de voz respondeu ${res.status}` };
}

export async function numerosDisponiveis(ddd: string): Promise<string[]> {
  const r = await chamar(`disponiveis?ddd=${encodeURIComponent(ddd)}`);
  if (!r.ok) throw new Error(r.erro ?? "sem resposta");
  return Array.isArray(r.numeros) ? (r.numeros as string[]) : [];
}

export interface ResultadoDoCadastro {
  ok: boolean;
  erro?: string;
  grupoId?: string;
  pedidoId?: string;
  numero?: string;
  status?: string;
}

/** Repassa o formulário (campos + arquivos) do cliente. Nada disto fica guardado no Atenza. */
export async function enviarCadastro(form: FormData): Promise<ResultadoDoCadastro> {
  return (await chamar("cadastro", { method: "POST", body: form })) as ResultadoDoCadastro;
}

export async function statusDoPedido(
  pedidoId: string,
  orgId: string,
): Promise<{ ok: boolean; status?: string; numero?: string | null; requisitos?: string | null; erro?: string }> {
  return (await chamar(
    `status?pedido=${encodeURIComponent(pedidoId)}&org=${encodeURIComponent(orgId)}`,
  )) as { ok: boolean; status?: string; numero?: string | null; requisitos?: string | null; erro?: string };
}

export interface ItemDeConhecimento {
  category: "service" | "pricing" | "hours" | "area" | "faq" | "policy" | "website";
  title: string;
  content: string;
  sourceUrl?: string;
}

export async function enviarConhecimento(orgId: string, itens: ItemDeConhecimento[]): Promise<RespostaDoMotor> {
  return chamar("conhecimento", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ orgId, itens }),
  });
}

export async function cancelarLinha(orgId: string, numero: string): Promise<RespostaDoMotor> {
  return chamar("cancelar", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ orgId, numero }),
  });
}

/** Como a linha atende: tocar o celular primeiro (só número novo) e o atendimento especial. */
export async function enviarConfiguracao(
  orgId: string,
  numero: string,
  config: {
    roteamento: { modo: "ia" | "toca_primeiro"; celular: string | null; segundos: number };
    especial: { recado: string; inicio: string; fim: string } | null;
  },
): Promise<RespostaDoMotor> {
  return chamar("config", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ orgId, numero, ...config }),
  });
}

/**
 * O áudio de uma ligação gravada, como o motor de voz devolve (MP3, com Range
 * para o player poder avançar). Devolve a resposta crua: quem chama repassa o
 * corpo ao navegador sem carregar o arquivo inteiro na memória.
 */
export async function buscarGravacao(orgId: string, gravacao: string, range: string | null): Promise<Response> {
  const { url, segredo } = base();
  return fetch(
    `${url}/api/internal/atenza/telefone/gravacao?org=${encodeURIComponent(orgId)}&g=${encodeURIComponent(gravacao)}`,
    {
      headers: { authorization: `Bearer ${segredo}`, ...(range ? { range } : {}) },
      signal: AbortSignal.timeout(30_000),
      cache: "no-store",
    },
  );
}

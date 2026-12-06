/**
 * GET/POST /api/v1/cron/agent-worker
 *
 * Mantém o agent-worker (a IA que responde no WhatsApp, follow-ups, fila de
 * jobs, crons internos) VIVO dentro do processo deste app.
 *
 * Por quê: o worker rodava num contêiner próprio numa VM que deixou de existir.
 * Um segundo processo Node pesa ~200 MB; embutido no processo do site ele
 * reaproveita o runtime já carregado. Um relógio externo (Cloudflare, de minuto
 * em minuto — ver `cloudflare/relogio/`) chama esta rota: se o worker não está
 * rodando (deploy novo, contêiner reiniciado, boot que falhou), ele sobe; se
 * está, a rota só devolve o estado. O pior caso é ~1 min sem worker depois de
 * um restart — e nenhum job se perde: a fila (job_queue) é durável e o reaper
 * devolve o que estava em voo.
 *
 * Vários processos com worker ao mesmo tempo (deploy azul/verde) é seguro: o
 * claim é `FOR UPDATE SKIP LOCKED` dentro de advisory lock (queue.ts).
 *
 * Só SOBE o worker com `?ligar=1` (o que o relógio da Cloudflare manda). Sem
 * isso a rota apenas informa o estado — no self-host com contêiner `worker`
 * próprio, o `scheduler` chama esta rota sem o parâmetro e nada duplica.
 *
 * Auth: `Authorization: Bearer <INTERNAL_CRON_SECRET | INTERNAL_SECRET>` (ou
 * `X-Cron-Secret`), igual às demais rotas de cron.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { ok, fail } from "@/lib/api/wrappers";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface EstadoDoWorker {
  rodando: Promise<void> | null;
  parar: AbortController | null;
  iniciadoEm: string | null;
  partidas: number;
  ultimoErro: string | null;
  ultimoErroEm: string | null;
}

const global_ = globalThis as typeof globalThis & {
  __atenzaWorker?: EstadoDoWorker;
  __atenzaWorkerEmbutido?: boolean;
};

function estado(): EstadoDoWorker {
  global_.__atenzaWorker ??= {
    rodando: null,
    parar: null,
    iniciadoEm: null,
    partidas: 0,
    ultimoErro: null,
    ultimoErroEm: null,
  };
  return global_.__atenzaWorker;
}

function primeiraLinha(err: unknown): string {
  const m = err instanceof Error ? err.message : String(err);
  return (m.split("\n", 1)[0] ?? "").slice(0, 300);
}

async function garantirWorker(): Promise<"ja_rodando" | "iniciado"> {
  const e = estado();
  if (e.rodando) return "ja_rodando";
  // A marca PRECISA vir antes do import: o módulo lê no topo.
  global_.__atenzaWorkerEmbutido = true;
  const { iniciarWorkerEmbutido } = await import("@/workers/agent-worker/main");
  if (e.rodando) return "ja_rodando"; // outra chamada ganhou durante o import
  const parar = new AbortController();
  e.parar = parar;
  e.iniciadoEm = new Date().toISOString();
  e.partidas += 1;
  e.rodando = iniciarWorkerEmbutido(parar.signal)
    .catch((err: unknown) => {
      e.ultimoErro = primeiraLinha(err);
      e.ultimoErroEm = new Date().toISOString();
      logger.error("[agent-worker.cron] worker embutido parou com erro", { error: e.ultimoErro });
    })
    .finally(() => {
      if (e.parar === parar) {
        e.rodando = null;
        e.parar = null;
      }
    });
  return "iniciado";
}

async function handle(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();

  const auth = req.headers.get("authorization") ?? "";
  const bearer = auth.startsWith("Bearer ") ? auth.slice("Bearer ".length).trim() : "";
  const headerSecret = req.headers.get("x-cron-secret")?.trim() ?? "";
  const provided = bearer || headerSecret;

  const accepted: string[] = [];
  if (env.INTERNAL_CRON_SECRET) accepted.push(env.INTERNAL_CRON_SECRET);
  if (env.INTERNAL_SECRET) accepted.push(env.INTERNAL_SECRET);
  if (accepted.length === 0 || !provided || !accepted.includes(provided)) {
    return fail("forbidden", "Cron secret missing or invalid.", 403, { requestId });
  }

  const ligar = req.nextUrl.searchParams.get("ligar") === "1";
  let acao: "ja_rodando" | "iniciado" | "falhou" | "so_estado";
  try {
    acao = ligar ? await garantirWorker() : "so_estado";
  } catch (err) {
    const e = estado();
    e.ultimoErro = primeiraLinha(err);
    e.ultimoErroEm = new Date().toISOString();
    acao = "falhou";
  }
  const e = estado();
  return ok(
    {
      acao,
      rodando: e.rodando !== null,
      iniciado_em: e.iniciadoEm,
      partidas: e.partidas,
      ultimo_erro: e.ultimoErro,
      ultimo_erro_em: e.ultimoErroEm,
      uptime_s: Math.round(process.uptime()),
    },
    { requestId },
  );
}

export async function GET(req: NextRequest): Promise<Response> {
  return handle(req);
}

export async function POST(req: NextRequest): Promise<Response> {
  return handle(req);
}

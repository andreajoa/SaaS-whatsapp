/**
 * GET|POST /api/v1/cron/resumo-do-atendimento — a cada 5 min.
 *
 * Resume as conversas que a IA atendeu e que pararam (o cliente parou de
 * escrever há 15 min ou mais), grava o resumo como nota interna e manda para o
 * WhatsApp do dono que ligou a opção em Configurações › Notificações.
 * Ver `lib/resumo/resumo-do-atendimento.ts`.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { ok, fail } from "@/lib/api/wrappers";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { rodarResumos } from "@/lib/resumo/resumo-do-atendimento";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

async function handle(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const auth = req.headers.get("authorization") ?? "";
  const provided = auth.startsWith("Bearer ") ? auth.slice("Bearer ".length).trim() : "";
  const accepted = [env.INTERNAL_CRON_SECRET, env.INTERNAL_SECRET].filter(Boolean);
  if (accepted.length === 0 || !provided || !accepted.includes(provided)) {
    return fail("forbidden", "Cron secret missing or invalid.", 403, { requestId });
  }
  try {
    const r = await rodarResumos(createAdminClient());
    if (r.falhas.length > 0) {
      logger.warn("[resumo-do-atendimento] rodada com falhas", { requestId, falhas: r.falhas.slice(0, 5) });
    }
    return ok({ ...r, falhas: r.falhas.length }, { requestId });
  } catch (err) {
    logger.error("[resumo-do-atendimento] rodada falhou", {
      requestId,
      error: err instanceof Error ? err.message : String(err),
    });
    return fail("internal_error", "Falha na rodada de resumos.", 500, { requestId });
  }
}

export async function GET(req: NextRequest): Promise<Response> {
  return handle(req);
}

export async function POST(req: NextRequest): Promise<Response> {
  return handle(req);
}

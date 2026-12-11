/**
 * GET|POST /api/v1/cron/ligacoes-ia — a cada 15 min.
 *
 * Acompanha os pedidos de número (ligações atendidas pela IA) em análise na
 * operadora e liga a linha quando aprovada. Ver `lib/ligacoes-ia/ativar.ts`.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { ok, fail } from "@/lib/api/wrappers";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { verificarPedidos } from "@/lib/ligacoes-ia/ativar";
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
    const r = await verificarPedidos(createAdminClient());
    if (r.falhas.length > 0) {
      logger.warn("[ligacoes-ia] rodada com falhas", { requestId, falhas: r.falhas.slice(0, 5) });
    }
    return ok({ ...r, falhas: r.falhas.length }, { requestId });
  } catch (err) {
    logger.error("[ligacoes-ia] rodada falhou", {
      requestId,
      error: err instanceof Error ? err.message : String(err),
    });
    return fail("internal_error", "Falha ao verificar os pedidos de número.", 500, { requestId });
  }
}

export async function GET(req: NextRequest): Promise<Response> {
  return handle(req);
}

export async function POST(req: NextRequest): Promise<Response> {
  return handle(req);
}

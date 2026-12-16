/**
 * POST /api/v1/webhooks/ligacao-ia/agenda — a IA do telefone consulta e marca
 * horário na agenda do Atenza durante a ligação. Ver
 * `lib/ligacoes-ia/agenda-na-ligacao.ts`.
 *
 * Autenticação: `Bearer INTERNAL_CRON_SECRET` (ou `INTERNAL_SECRET`), o mesmo
 * segredo do webhook da ligação terminada.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { ok, fail } from "@/lib/api/wrappers";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { agendaNaLigacao, pedidoDaAgenda } from "@/lib/ligacoes-ia/agenda-na-ligacao";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const auth = req.headers.get("authorization") ?? "";
  const provided = auth.startsWith("Bearer ") ? auth.slice("Bearer ".length).trim() : "";
  const accepted = [env.INTERNAL_CRON_SECRET, env.INTERNAL_SECRET].filter(Boolean);
  if (accepted.length === 0 || !provided || !accepted.includes(provided)) {
    return fail("forbidden", "Secret missing or invalid.", 403, { requestId });
  }
  const parsed = pedidoDaAgenda.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("validation_failed", parsed.error.message, 400, { requestId });
  try {
    return ok(await agendaNaLigacao(createAdminClient(), parsed.data, requestId), { requestId });
  } catch (err) {
    logger.error("[ligacao-ia/agenda] falhou", { requestId, acao: parsed.data.acao, error: err instanceof Error ? err.message : String(err) });
    return fail("internal_error", "Falha ao consultar a agenda.", 500, { requestId });
  }
}

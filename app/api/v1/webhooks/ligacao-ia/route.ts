/**
 * POST /api/v1/webhooks/ligacao-ia — o motor de voz avisa que uma ligação
 * atendida pela IA terminou. Ver `lib/ligacoes-ia/registrar.ts`.
 *
 * Autenticação: `Bearer INTERNAL_CRON_SECRET` (ou `INTERNAL_SECRET`), o mesmo
 * segredo que o Atenza usa para falar com o motor.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { ok, fail } from "@/lib/api/wrappers";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { contarLigacao } from "@/lib/ligacoes-ia/consumo";
import { registrarLigacao } from "@/lib/ligacoes-ia/registrar";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const schema = z.object({
  orgId: z.string().uuid(),
  callId: z.string().min(1).max(120),
  from: z.string().max(40).default(""),
  to: z.string().max(40).default(""),
  durationSeconds: z.number().int().min(0).max(6 * 3600),
  outcome: z.string().max(60).nullable().default(null),
  transcript: z.array(z.object({ role: z.string().max(20), text: z.string().max(4000) })).max(400).default([]),
  endedAt: z.string().max(40),
  gravacao: z.string().uuid().optional(),
});

export async function POST(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const auth = req.headers.get("authorization") ?? "";
  const provided = auth.startsWith("Bearer ") ? auth.slice("Bearer ".length).trim() : "";
  const accepted = [env.INTERNAL_CRON_SECRET, env.INTERNAL_SECRET].filter(Boolean);
  if (accepted.length === 0 || !provided || !accepted.includes(provided)) {
    return fail("forbidden", "Secret missing or invalid.", 403, { requestId });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("validation_failed", parsed.error.message, 400, { requestId });

  try {
    // O dono atendeu no celular (toca primeiro): não há resumo, só os minutos no plano.
    if (parsed.data.outcome === "atendida_pelo_dono") {
      const c = await contarLigacao(createAdminClient(), parsed.data.orgId, {
        id: parsed.data.callId,
        segundos: parsed.data.durationSeconds,
        quem: "dono",
      });
      return ok({ ignorada: c.ignorada ?? null, contada: !c.ignorada }, { requestId });
    }
    const r = await registrarLigacao(createAdminClient(), parsed.data);
    if (r.falhas.length > 0) logger.warn("[ligacao-ia] registrada com falhas", { requestId, falhas: r.falhas });
    return ok(
      { ignorada: r.ignorada ?? null, contactId: r.contactId ?? null, enviadaAoDono: Boolean(r.enviadaAoDono), minutos: r.minutos ?? 0, falhas: r.falhas.length },
      { requestId },
    );
  } catch (err) {
    logger.error("[ligacao-ia] falhou", { requestId, error: err instanceof Error ? err.message : String(err) });
    return fail("internal_error", "Falha ao registrar a ligação.", 500, { requestId });
  }
}

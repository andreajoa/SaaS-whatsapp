/**
 * /api/v1/agenda/horario-do-site — "Achamos seu horário no site. Usar na agenda?"
 *
 * GET  → (qualquer membro, inclusive suporte só-leitura) a sugestão (o horário que a leitura do site achou) e se ainda há
 *        responsável de atendimento sem horário publicado.
 * POST → manager+ confirma: grava a jornada SÓ em quem ainda não publicou.
 *
 * Regras em `lib/agenda/usar-horario-do-site.ts`. O horário gravado é o que o
 * worker guardou — o corpo da requisição não carrega jornada nenhuma.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { ok, fail } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { roleAtLeast } from "@/lib/auth/types";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { estadoDoHorarioDoSite, jornadaDoSite } from "@/lib/agenda/usar-horario-do-site";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("viewer", { requestId, resource: "horario_do_site" });
  if (!authz.ok) return authz.response;
  try {
    const { sugestao, semHorario } = await estadoDoHorarioDoSite(createAdminClient(), authz.org.orgId);
    return ok(
      {
        sugestao,
        sem_horario: semHorario.length,
        pode_aplicar: roleAtLeast(authz.org.role, "manager"),
      },
      { requestId },
    );
  } catch (err) {
    logger.error("[agenda/horario-do-site] leitura falhou", { requestId, error: err instanceof Error ? err.message : String(err) });
    return fail("internal_error", "Falha ao ler o horário do site.", 500, { requestId });
  }
}

export async function POST(_req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "horario_do_site" });
  if (!authz.ok) return authz.response;
  const orgId = authz.org.orgId;

  try {
    const { sugestao, semHorario } = await estadoDoHorarioDoSite(createAdminClient(), orgId);
    if (!sugestao) return fail("not_found", "Nenhum horário encontrado no site.", 404, { requestId });
    if (semHorario.length === 0) return ok({ aplicado: 0 }, { requestId });

    // Cliente da SESSÃO: a RLS de attendant_availability (própria OU manager)
    // continua de guarda, como no editor da Equipe.
    const supabase = await createClient();
    const agora = new Date().toISOString();
    let aplicado = 0;
    for (const { userId, fuso } of semHorario) {
      const schedule = jornadaDoSite(sugestao, fuso, authz.user.timezone);
      if (!schedule) continue;
      const { error } = await supabase
        .from("attendant_availability")
        .upsert(
          { organization_id: orgId, user_id: userId, schedule, updated_at: agora },
          { onConflict: "organization_id,user_id" },
        );
      if (error) throw new Error(error.message);
      aplicado += 1;
      void audit({
        action: "attendant.availability_changed",
        actorUserId: authz.user.id,
        organizationId: orgId,
        resourceType: "attendant_availability",
        resourceId: userId,
        requestId,
        metadata: {
          target_user_id: userId,
          changed_by_self: userId === authz.user.id,
          fields_changed: ["schedule"],
          origem: "horario_do_site",
          pagina: sugestao.pagina ?? null,
        },
      });
    }
    return ok({ aplicado }, { requestId });
  } catch (err) {
    logger.error("[agenda/horario-do-site] aplicar falhou", { requestId, error: err instanceof Error ? err.message : String(err) });
    return fail("internal_error", "Falha ao usar o horário do site.", 500, { requestId });
  }
}

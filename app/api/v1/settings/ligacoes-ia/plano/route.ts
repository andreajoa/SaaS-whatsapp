/**
 * POST /api/v1/settings/ligacoes-ia/plano — sobe o plano de ligações.
 * Corpo: { plano: "pro" | "crew" }. Só admin; só para cima (ver `lib/ligacoes-ia/plano.ts`).
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { ok, fail } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { traduzir } from "@/lib/i18n/dicionario";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { ehPlanoDeLigacao } from "@/lib/ligacoes-ia/modos";
import { ErroDoPlano, escolherPlano } from "@/lib/ligacoes-ia/plano";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;
  const requestId = randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "settings_ligacoes_ia" });
  if (!authz.ok) return authz.response;
  const t = (s: string) => traduzir(s, authz.user.idioma);
  const b = (await req.json().catch(() => null)) as { plano?: unknown } | null;
  if (!b || !ehPlanoDeLigacao(b.plano)) return fail("validation_failed", t("Pedido inválido."), 422, { requestId });
  try {
    const r = await escolherPlano(createAdminClient(), authz.org.orgId, b.plano);
    void audit({
      action: "settings.ligacoes_ia_changed",
      organizationId: authz.org.orgId,
      resourceType: "organizations",
      resourceId: authz.org.orgId,
      requestId,
      metadata: { mudanca: "plano", plano: r.plano },
    });
    return ok(r, { requestId });
  } catch (err) {
    if (err instanceof ErroDoPlano) return fail("unprocessable_entity", t(err.message), err.status, { requestId });
    return fail("internal_error", t("Não deu certo. Tente de novo."), 500, { requestId });
  }
}

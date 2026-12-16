/**
 * POST /api/v1/settings/ligacoes-ia/recarga — abre o pagamento (Pix ou cartão)
 * para colocar saldo de ligações. Corpo: { reais: number }. O crédito entra
 * pelo webhook do Stripe quando o Pix compensa — nunca pela volta da tela.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { ok, fail } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { env } from "@/lib/env";
import { traduzir } from "@/lib/i18n/dicionario";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { ErroDoPlano, iniciarRecarga } from "@/lib/ligacoes-ia/plano";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

function baseUrl(req: NextRequest): string {
  const configurada = env.NEXT_PUBLIC_APP_URL;
  const usavel = configurada && !configurada.includes("placeholder.invalid") ? configurada : null;
  return usavel ?? req.headers.get("origin") ?? `${req.nextUrl.protocol}//${req.nextUrl.host}`;
}

export async function POST(req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;
  const requestId = randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "settings_ligacoes_ia" });
  if (!authz.ok) return authz.response;
  const t = (s: string) => traduzir(s, authz.user.idioma);
  const b = (await req.json().catch(() => null)) as { reais?: unknown } | null;
  try {
    const r = await iniciarRecarga(createAdminClient(), authz.org.orgId, {
      reais: b?.reais,
      email: authz.user.email,
      returnUrl: `${baseUrl(req)}/app/settings/ligacoes-ia?recarga=ok`,
    });
    return ok(r, { requestId });
  } catch (err) {
    if (err instanceof ErroDoPlano) return fail("unprocessable_entity", t(err.message), err.status, { requestId });
    return fail("internal_error", t("Não deu certo. Tente de novo."), 500, { requestId });
  }
}

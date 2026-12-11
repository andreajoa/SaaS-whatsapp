/** GET /api/v1/settings/ligacoes-ia/numeros?ddd=11 — números livres no DDD, ao vivo. */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { ok, fail } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { numerosDisponiveis } from "@/lib/channels/telefone-ia";
import { traduzir } from "@/lib/i18n/dicionario";
import { numeroLegivel } from "@/lib/ligacoes-ia/ligacoes";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "settings_ligacoes_ia" });
  if (!authz.ok) return authz.response;
  const t = (s: string) => traduzir(s, authz.user.idioma);
  const ddd = req.nextUrl.searchParams.get("ddd") ?? "";
  if (!/^\d{2}$/.test(ddd)) return fail("validation_failed", t("DDD inválido."), 400, { requestId });
  try {
    const numeros = await numerosDisponiveis(ddd);
    return ok({ numeros: numeros.map((n) => ({ e164: n, legivel: numeroLegivel(n) })) }, { requestId });
  } catch {
    return fail("unprocessable_entity", t("Não consegui buscar os números agora. Tente de novo em alguns minutos."), 502, { requestId });
  }
}

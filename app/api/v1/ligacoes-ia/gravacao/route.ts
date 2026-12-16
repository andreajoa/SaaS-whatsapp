/**
 * GET /api/v1/ligacoes-ia/gravacao?contato=<id>&g=<gravação> — o áudio de uma
 * ligação que a IA atendeu, para o player da ficha do contato.
 *
 * O arquivo mora no motor de voz; o navegador nunca fala com ele. Só sai áudio
 * quando a gravação pedida está registrada na ficha de um contato DA
 * ORGANIZAÇÃO de quem pede — o id da gravação sozinho não abre nada, e quem vê
 * a ficha (e a transcrição) é quem pode ouvir.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { fail } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { buscarGravacao, motorDeVozConfigurado } from "@/lib/channels/telefone-ia";
import { ligacoesDoContato } from "@/lib/ligacoes-ia/historico";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export async function GET(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("viewer", { requestId, resource: "ligacoes_ia_gravacao" });
  if (!authz.ok) return authz.response;

  const contato = req.nextUrl.searchParams.get("contato") ?? "";
  const gravacao = req.nextUrl.searchParams.get("g") ?? "";
  if (!UUID.test(contato) || !UUID.test(gravacao)) {
    return fail("validation_failed", "Gravação inválida.", 400, { requestId });
  }
  if (!motorDeVozConfigurado()) return fail("not_found", "Gravação não encontrada.", 404, { requestId });

  const { data: c, error } = await createAdminClient()
    .from("contacts")
    .select("source_metadata, is_anonymized")
    .eq("id", contato)
    .eq("organization_id", authz.org.orgId)
    .maybeSingle();
  if (error) return fail("internal_error", "Falha ao abrir a gravação.", 500, { requestId });
  const registrada = c && !c.is_anonymized && ligacoesDoContato(c.source_metadata).some((l) => l.gravacao === gravacao);
  if (!registrada) return fail("not_found", "Gravação não encontrada.", 404, { requestId });

  try {
    const r = await buscarGravacao(authz.org.orgId, gravacao, req.headers.get("range"));
    if (!r.ok || !r.body) return fail("not_found", "Gravação não encontrada.", 404, { requestId });
    const headers = new Headers({
      "Content-Type": "audio/mpeg",
      "Cache-Control": "private, max-age=3600",
      "Accept-Ranges": "bytes",
      "X-Request-Id": requestId,
    });
    for (const h of ["content-length", "content-range"]) {
      const v = r.headers.get(h);
      if (v) headers.set(h, v);
    }
    return new Response(r.body, { status: r.status, headers });
  } catch (err) {
    logger.error("[ligacoes-ia/gravacao] falhou", { requestId, error: err instanceof Error ? err.message : String(err) });
    return fail("internal_error", "Falha ao abrir a gravação.", 500, { requestId });
  }
}

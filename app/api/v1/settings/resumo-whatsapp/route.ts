import { requireSupportWrite } from "@/lib/impersonate/support";
/**
 * Resumo de cada atendimento no WhatsApp do dono.
 *
 * GET   — o que está configurado.
 * PATCH — { ativo, numero } liga/desliga e guarda o número pessoal do dono.
 * POST  — manda um resumo DE EXEMPLO para o número, para o dono ver como chega.
 *
 * Fica em `organizations.settings.resumo_whatsapp`: um ajuste por organização,
 * lido pelo cron `resumo-do-atendimento`.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { ok, fail } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { traduzir } from "@/lib/i18n/dicionario";
import { enviarResumoNoWhatsApp, linhaDoAtenza } from "@/lib/channels/resumo-do-dono";
import { normalizarNumeroDoDono } from "@/lib/resumo/resumo-do-atendimento";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const patchSchema = z.object({ ativo: z.boolean(), numero: z.string().trim().max(40) }).strict();

async function lerSettings(orgId: string): Promise<Record<string, unknown>> {
  const { data, error } = await createAdminClient()
    .from("organizations")
    .select("settings")
    .eq("id", orgId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data?.settings as Record<string, unknown> | null) ?? {};
}

function estado(settings: Record<string, unknown>): { ativo: boolean; numero: string; disponivel: boolean } {
  const r = (settings.resumo_whatsapp ?? {}) as { ativo?: unknown; numero?: unknown };
  return {
    ativo: r.ativo === true,
    numero: typeof r.numero === "string" ? r.numero : "",
    disponivel: linhaDoAtenza() !== null,
  };
}

export async function GET(_req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "settings_resumo_whatsapp" });
  if (!authz.ok) return authz.response;
  try {
    return ok(estado(await lerSettings(authz.org.orgId)), { requestId });
  } catch (err) {
    return fail("internal_error", err instanceof Error ? err.message : "erro", 500, { requestId });
  }
}

export async function PATCH(req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;
  const requestId = randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "settings_resumo_whatsapp" });
  if (!authz.ok) return authz.response;
  const { user, org } = authz;
  const t = (s: string) => traduzir(s, user.idioma);

  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return fail("validation_failed", "Corpo esperado: { ativo: boolean, numero: string }.", 400, { requestId });
  }
  const numero = parsed.data.numero ? normalizarNumeroDoDono(parsed.data.numero) : null;
  if (parsed.data.ativo && !numero) {
    return fail(
      "validation_failed",
      t("Número inválido. Use DDD + número, por exemplo (11) 99999-8888, ou +país para fora do Brasil."),
      422,
      { requestId },
    );
  }

  try {
    const atuais = await lerSettings(org.orgId);
    const novo = { ativo: parsed.data.ativo, numero: numero ?? "" };
    const admin = createAdminClient();
    const { error } = await admin
      .from("organizations")
      .update({ settings: { ...atuais, resumo_whatsapp: novo } })
      .eq("id", org.orgId);
    if (error) return fail("internal_error", error.message, 500, { requestId });

    void audit({
      action: "settings.resumo_whatsapp_changed",
      actorUserId: user.id,
      organizationId: org.orgId,
      resourceType: "organization",
      resourceId: org.orgId,
      requestId,
      metadata: { ativo: novo.ativo },
    });
    return ok({ ...novo, disponivel: linhaDoAtenza() !== null }, { requestId });
  } catch (err) {
    return fail("internal_error", err instanceof Error ? err.message : "erro", 500, { requestId });
  }
}

/** Manda um resumo de exemplo — o dono vê exatamente como vai chegar. */
export async function POST(_req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;
  const requestId = randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "settings_resumo_whatsapp" });
  if (!authz.ok) return authz.response;
  const t = (s: string) => traduzir(s, authz.user.idioma);

  const atual = estado(await lerSettings(authz.org.orgId));
  const numero = atual.numero ? normalizarNumeroDoDono(atual.numero) : null;
  if (!numero) {
    return fail("validation_failed", t("Salve o seu número antes de mandar o teste."), 422, { requestId });
  }
  const es = authz.user.idioma === "es";
  const r = await enviarResumoNoWhatsApp({
    numeroDoDono: numero,
    idioma: es ? "es" : "pt-BR",
    telefoneDoCliente: "+55 11 98888-7777",
    conversationId: "exemplo",
    resumo: es
      ? {
          nome: "María (ejemplo)",
          o_que_queria: "presupuesto de limpieza de sofá para el sábado",
          proximo_passo: "llamar para confirmar el horario",
          urgente: false,
        }
      : {
          nome: "Maria (exemplo)",
          o_que_queria: "orçamento de limpeza de sofá para sábado",
          proximo_passo: "ligar para confirmar o horário",
          urgente: false,
        },
  });
  if (!r.ok) {
    return fail(
      "unprocessable_entity",
      t("Não consegui mandar o teste agora. Tente de novo em alguns minutos."),
      502,
      { requestId, details: { motivo: r.motivo } },
    );
  }
  return ok({ enviado: true }, { requestId });
}

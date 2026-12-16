/**
 * "Achamos seu horário no site. Usar na agenda?" — o lado do servidor.
 *
 * A leitura do site (`workers/rag-indexer.ts`) guarda em
 * `ai_knowledge_sources.source_metadata.horario_do_site` o horário de
 * atendimento que achou. Aqui se decide:
 *
 *   - SE há sugestão a oferecer: há horário guardado E algum responsável de
 *     atendimento (o `default_owner_user_id` dos tipos ativos — é a jornada
 *     DELE que a agenda consulta, ver `lib/agenda/consulta.ts`) ainda não
 *     publicou horário nenhum;
 *   - e, quando o dono confirma, grava a jornada SÓ em quem ainda não tem.
 *
 * ⚠️ NUNCA sobrescreve jornada publicada. Quem já ajustou seus horários à mão
 * não perde o ajuste porque o site foi relido.
 *
 * O horário vem SEMPRE do que o worker guardou, nunca do corpo da requisição:
 * o botão confirma o que a tela mostrou, e não serve para gravar jornada
 * arbitrária por um caminho que não passa pelo editor da Equipe.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { lerJornadaDoBanco } from "@/lib/agenda/jornada";
import { lerHorarioGuardado, type HorarioDoSite } from "@/lib/agenda/horario-do-site";
import { availabilityScheduleSchema, type AvailabilitySchedule } from "@/lib/schemas/routing";

export const FUSO_PADRAO = "America/Sao_Paulo";

export interface EstadoDoHorarioDoSite {
  sugestao: HorarioDoSite | null;
  /** Responsáveis por atendimento que ainda não publicaram horário. */
  semHorario: Array<{ userId: string; fuso: string | null }>;
}

export async function estadoDoHorarioDoSite(admin: SupabaseClient, orgId: string): Promise<EstadoDoHorarioDoSite> {
  const { data: fontes, error: erroFontes } = await admin
    .from("ai_knowledge_sources")
    .select("source_metadata, updated_at")
    .eq("organization_id", orgId)
    .eq("source_type", "site")
    .eq("is_active", true)
    .order("updated_at", { ascending: false })
    .limit(10);
  if (erroFontes) throw new Error(erroFontes.message);
  let sugestao: HorarioDoSite | null = null;
  for (const f of fontes ?? []) {
    sugestao = lerHorarioGuardado((f.source_metadata as Record<string, unknown> | null)?.horario_do_site);
    if (sugestao) break;
  }
  if (!sugestao) return { sugestao: null, semHorario: [] };

  const { data: tipos, error: erroTipos } = await admin
    .from("calendar_event_types")
    .select("default_owner_user_id")
    .eq("organization_id", orgId)
    .eq("is_active", true);
  if (erroTipos) throw new Error(erroTipos.message);
  const donos = [...new Set((tipos ?? []).map((t) => t.default_owner_user_id).filter((v): v is string => !!v))];
  if (donos.length === 0) return { sugestao, semHorario: [] };

  const { data: disp, error: erroDisp } = await admin
    .from("attendant_availability")
    .select("user_id, schedule")
    .eq("organization_id", orgId)
    .in("user_id", donos);
  if (erroDisp) throw new Error(erroDisp.message);
  const porDono = new Map((disp ?? []).map((d) => [d.user_id as string, d.schedule as unknown]));

  const semHorario: EstadoDoHorarioDoSite["semHorario"] = [];
  for (const userId of donos) {
    const cru = porDono.get(userId);
    const leitura = lerJornadaDoBanco(cru);
    // Jornada corrompida também NÃO é sobrescrita: é caso para o editor da
    // Equipe, onde a pessoa vê o que estava lá.
    if (leitura.ok && leitura.publicouHorarios) continue;
    if (!leitura.ok && cru !== null && cru !== undefined) continue;
    const fuso = cru && typeof cru === "object" && typeof (cru as { timezone?: unknown }).timezone === "string"
      ? ((cru as { timezone: string }).timezone)
      : null;
    semHorario.push({ userId, fuso });
  }
  return { sugestao, semHorario };
}

/** A jornada que será gravada: as janelas do site, no fuso de quem atende. */
export function jornadaDoSite(sugestao: HorarioDoSite, ...fusos: Array<string | null | undefined>): AvailabilitySchedule | null {
  for (const fuso of [...fusos, FUSO_PADRAO]) {
    if (!fuso) continue;
    const r = availabilityScheduleSchema.safeParse({ timezone: fuso, windows: sugestao.windows });
    if (r.success) return r.data;
  }
  return null;
}

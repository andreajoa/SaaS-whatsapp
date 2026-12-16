/**
 * Uma ligação que a IA atendeu terminou: o que o Atenza faz com ela.
 *
 *   1. resume (quem, o que queria, próximo passo) com a IA da instalação;
 *   2. acha ou cria o CONTATO pelo telefone de quem ligou e guarda o resumo na
 *      ficha dele (`source_metadata.ligacoes_ia`, as 20 últimas); se ele já tem
 *      conversa no WhatsApp, o resumo vira nota interna dela; se tem lead, vira
 *      atividade na linha do tempo;
 *   3. manda o resumo ao WhatsApp do dono (se ele ligou o resumo em
 *      Configurações › Notificações);
 *   4. lança os minutos no medidor do Stripe da assinatura do cliente.
 *
 * Cada passo é independente: falhar o WhatsApp não impede a cobrança, e falhar
 * a cobrança não apaga o resumo. As falhas voltam em `falhas` para o log.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { lancarUsoNoMedidor } from "@/lib/billing/stripe";
import { instalacaoCobra } from "@/lib/billing/planos";
import { enviarResumoNoWhatsApp } from "@/lib/channels/resumo-do-dono";
import { contarLigacao } from "@/lib/ligacoes-ia/consumo";
import {
  EVENTO_DE_MINUTOS,
  lerEstadoDaLinha,
  minutosCobrados,
  telefoneDeQuemLigou,
  transcricaoDaLigacao,
  type LigacaoTerminada,
} from "@/lib/ligacoes-ia/ligacoes";
import {
  AUTOR_DA_NOTA,
  gerarResumo,
  lerConfigDoResumo,
  notaDoResumo,
  type Resumo,
} from "@/lib/resumo/resumo-do-atendimento";

const NAO_INFORMOU = /^(não informou|no informó|not provided)$/i;

export interface ResultadoDoRegistro {
  ignorada?: string;
  contactId?: string;
  resumo?: Resumo;
  enviadaAoDono?: boolean;
  minutos?: number;
  falhas: string[];
}

export async function registrarLigacao(
  admin: SupabaseClient,
  l: LigacaoTerminada,
  deps: {
    gerar?: typeof gerarResumo;
    enviar?: typeof enviarResumoNoWhatsApp;
    lancar?: typeof lancarUsoNoMedidor;
    contar?: typeof contarLigacao;
  } = {},
): Promise<ResultadoDoRegistro> {
  const gerar = deps.gerar ?? gerarResumo;
  const enviar = deps.enviar ?? enviarResumoNoWhatsApp;
  const lancar = deps.lancar ?? lancarUsoNoMedidor;
  const contar = deps.contar ?? contarLigacao;
  const falhas: string[] = [];

  const { data: org, error: orgErr } = await admin
    .from("organizations")
    .select("id, settings, locale")
    .eq("id", l.orgId)
    .maybeSingle();
  if (orgErr) throw new Error(orgErr.message);
  if (!org) return { ignorada: "organizacao_inexistente", falhas };
  const linha = lerEstadoDaLinha(org.settings);
  if (!linha || linha.status !== "ativa") return { ignorada: "linha_nao_ativa", falhas };

  const locale = String(org.locale ?? "pt-BR");
  const idioma: "pt-BR" | "es" | "en" = locale.startsWith("es") ? "es" : locale.startsWith("en") ? "en" : "pt-BR";
  const telefone = telefoneDeQuemLigou(l.from);
  const texto = transcricaoDaLigacao(l.transcript);
  const minutos = minutosCobrados(l.durationSeconds);

  // 1. resumo
  let resumo: Resumo;
  if (!texto) {
    resumo = {
      nome: idioma === "es" ? "No informó" : "Não informou",
      o_que_queria: idioma === "es" ? "Colgó antes de hablar" : "Desligou antes de falar",
      dados_importantes: [],
      proximo_passo: telefone
        ? idioma === "es" ? "Devolver la llamada" : "Retornar a ligação"
        : idioma === "es" ? "Nada que hacer (número oculto)" : "Nada a fazer (número oculto)",
      urgente: false,
    };
  } else {
    try {
      resumo = await gerar(texto, idioma);
    } catch (err) {
      falhas.push(`resumo: ${err instanceof Error ? err.message : String(err)}`);
      resumo = {
        nome: idioma === "es" ? "No informó" : "Não informou",
        o_que_queria: texto.slice(0, 180),
        dados_importantes: [],
        proximo_passo: idioma === "es" ? "Leer la transcripción en el panel" : "Ler a transcrição no painel",
        urgente: false,
      };
    }
  }

  // 2. contato
  let contactId: string | undefined;
  if (telefone) {
    const { data: existente } = await admin
      .from("contacts")
      .select("id, name, display_name, source_metadata")
      .eq("organization_id", l.orgId)
      .eq("phone_number", telefone)
      .is("is_merged_into", null)
      .limit(1)
      .maybeSingle();
    const nomeDito = NAO_INFORMOU.test(resumo.nome.trim()) ? null : resumo.nome.trim().slice(0, 120);
    let metadados: Record<string, unknown> = {};
    if (existente) {
      contactId = existente.id as string;
      metadados = (existente.source_metadata as Record<string, unknown> | null) ?? {};
      const nomeSalvo = ((existente.display_name as string | null) || (existente.name as string | null))?.trim();
      if (nomeSalvo && !nomeDito) resumo.nome = nomeSalvo;
    } else {
      const { data: novo, error } = await admin
        .from("contacts")
        .insert({
          organization_id: l.orgId,
          phone_number: telefone,
          name: nomeDito,
          display_name: nomeDito,
          source: "ligacao_ia",
          source_metadata: {},
        })
        .select("id")
        .single();
      if (error) falhas.push(`contato: ${error.message}`);
      else contactId = novo.id as string;
    }

    if (contactId) {
      const anteriores = Array.isArray(metadados.ligacoes_ia) ? (metadados.ligacoes_ia as unknown[]) : [];
      const registro = {
        em: l.endedAt,
        duracao_s: l.durationSeconds,
        nome: resumo.nome,
        o_que_queria: resumo.o_que_queria,
        dados: resumo.dados_importantes,
        proximo_passo: resumo.proximo_passo,
        urgente: resumo.urgente,
        transcricao: texto.slice(0, 6000),
        ...(l.gravacao ? { gravacao: l.gravacao } : {}),
      };
      const { error: metaErr } = await admin
        .from("contacts")
        .update({ source_metadata: { ...metadados, ligacoes_ia: [registro, ...anteriores].slice(0, 20) }, last_activity_at: l.endedAt })
        .eq("id", contactId)
        .eq("organization_id", l.orgId);
      if (metaErr) falhas.push(`ficha: ${metaErr.message}`);

      const nota = `📞 ${notaDoResumo(resumo, telefone, idioma)}`;
      const { data: conversa } = await admin
        .from("conversations")
        .select("id")
        .eq("organization_id", l.orgId)
        .eq("contact_id", contactId)
        .order("last_message_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (conversa) {
        const { error } = await admin.from("conversation_notes").insert({
          organization_id: l.orgId,
          conversation_id: conversa.id,
          body: nota,
          created_by_name: AUTOR_DA_NOTA,
          created_by_user_id: null,
        });
        if (error) falhas.push(`nota: ${error.message}`);
      }

      const { data: lead } = await admin
        .from("crm_leads")
        .select("id")
        .eq("organization_id", l.orgId)
        .eq("contact_id", contactId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (lead) {
        const { error } = await admin.from("crm_lead_activities").insert({
          organization_id: l.orgId,
          lead_id: lead.id,
          contact_id: contactId,
          type: "ligacao_ia",
          source_module: "ai",
          payload: { resumo: nota, duracao_s: l.durationSeconds },
          metadata: { actor_kind: "system" },
          performed_at: l.endedAt,
        });
        if (error) falhas.push(`atividade: ${error.message}`);
      }
    }
  }

  // 3. WhatsApp do dono
  let enviadaAoDono = false;
  const cfg = lerConfigDoResumo(org.settings);
  if (cfg && contactId) {
    const r = await enviar({
      numeroDoDono: cfg.numero,
      idioma,
      resumo,
      telefoneDoCliente: telefone ?? "-",
      conversationId: contactId,
      tipo: "ligacao",
    });
    if (r.ok) enviadaAoDono = true;
    else falhas.push(`whatsapp: ${r.motivo}`);
  }

  // 4. minutos: com plano de ligações, descontam do plano (e do saldo Pix);
  //    linha antiga sem plano segue no medidor do Stripe, minuto a minuto.
  if (linha.plano) {
    try {
      await contar(admin, l.orgId, { id: `ligacao-${l.callId}`, segundos: l.durationSeconds, quem: "ia" });
    } catch (err) {
      falhas.push(`plano: ${err instanceof Error ? err.message : String(err)}`);
    }
  } else if (instalacaoCobra()) {
    const { data: assinatura } = await admin
      .from("org_subscriptions")
      .select("stripe_customer_id")
      .eq("organization_id", l.orgId)
      .maybeSingle();
    const customerId = (assinatura as { stripe_customer_id?: string | null } | null)?.stripe_customer_id;
    if (customerId) {
      try {
        await lancar({ evento: EVENTO_DE_MINUTOS, customerId, valor: minutos, identificador: `ligacao-${l.callId}` });
      } catch (err) {
        falhas.push(`cobranca: ${err instanceof Error ? err.message : String(err)}`);
      }
    } else {
      falhas.push("cobranca: organização sem cliente no Stripe");
    }
  }

  return { contactId, resumo, enviadaAoDono, minutos, falhas };
}

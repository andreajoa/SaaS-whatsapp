/**
 * CONSUMO DO PLANO DE LIGAÇÕES — conta cada ligação, desconta o saldo e avisa.
 *
 * Ordem do gasto: minutos do plano → saldo pré-pago (Pix) → pendente. A
 * ligação nunca é cortada; o que passar do plano sem saldo fica PENDENTE e é
 * descontado da próxima recarga. Com pendência acima de `LIMITE_PENDENTE` a IA
 * passa a atender curto (só anota o recado) até o dono recarregar ou subir de
 * plano — assim ninguém fica sem resposta e a conta não cresce sem limite.
 *
 * Avisos (uma vez por ciclo cada): 80% do plano, 100% do plano, saldo acabou.
 * Vão por e-mail aos administradores da empresa; a tela mostra o mesmo aviso.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { sendEmail } from "@/lib/email/resend";
import { env } from "@/lib/env";
import { enviarConfiguracao } from "@/lib/channels/telefone-ia";
import { configParaOMotor, gravarEstadoDaLinha, lerEstadoDaLinha, type EstadoDaLinha } from "@/lib/ligacoes-ia/ligacoes";
import {
  LIMITE_PENDENTE_CENTAVOS,
  MINUTO_EXTRA_CENTAVOS,
  consumirMinutos,
  fimDoMes,
  proximoPlanoDeLigacao,
  reais,
  resumoDoUso,
  usoDoCicloAtual,
  type ResumoDoUso,
} from "@/lib/ligacoes-ia/modos";

export { LIMITE_PENDENTE_CENTAVOS };

export function atendeCurto(estado: EstadoDaLinha): boolean {
  return (estado.dividaCentavos ?? 0) >= LIMITE_PENDENTE_CENTAVOS;
}

/** Fim do ciclo pago da assinatura; sem assinatura, o fim do mês. */
export async function fimDoCiclo(admin: SupabaseClient, orgId: string, agora: Date = new Date()): Promise<string> {
  const { data } = await admin
    .from("org_subscriptions")
    .select("current_period_end")
    .eq("organization_id", orgId)
    .maybeSingle();
  const fim = (data as { current_period_end?: string | null } | null)?.current_period_end;
  if (fim && Date.parse(fim) > agora.getTime()) return new Date(fim).toISOString();
  return fimDoMes(agora);
}

export interface ResultadoDaContagem {
  ignorada?: string;
  noPlano?: number;
  doSaldo?: number;
  pendente?: number;
  avisos?: number[];
}

export async function contarLigacao(
  admin: SupabaseClient,
  orgId: string,
  ligacao: { id: string; segundos: number; quem: "ia" | "dono" },
  deps: { avisar?: typeof avisarDono; motor?: typeof enviarConfiguracao } = {},
): Promise<ResultadoDaContagem> {
  const avisar = deps.avisar ?? avisarDono;
  const motor = deps.motor ?? enviarConfiguracao;
  const { data: org, error } = await admin.from("organizations").select("settings").eq("id", orgId).maybeSingle();
  if (error) throw new Error(error.message);
  const estado = lerEstadoDaLinha(org?.settings);
  if (!estado || estado.status !== "ativa") return { ignorada: "linha_nao_ativa" };
  if (!estado.plano) return { ignorada: "sem_plano" };

  const ate = await fimDoCiclo(admin, orgId);
  const uso = usoDoCicloAtual(estado.consumo, ate);
  const r = consumirMinutos(estado.plano, uso, estado.saldoCentavos ?? 0, {
    id: ligacao.id,
    minutos: Math.max(1, Math.ceil(ligacao.segundos / 60)),
    quem: ligacao.quem,
  });
  if (r.repetida) return { ignorada: "ja_contada" };

  const curtoAntes = atendeCurto(estado);
  const novo: EstadoDaLinha = {
    ...estado,
    consumo: r.uso,
    saldoCentavos: r.saldoCentavos,
    dividaCentavos: (estado.dividaCentavos ?? 0) + r.semSaldo * MINUTO_EXTRA_CENTAVOS,
  };
  await gravarEstadoDaLinha(orgId, novo);

  // Passou do limite de pendência: o motor passa a atender curto.
  if (!curtoAntes && atendeCurto(novo)) {
    await motor(orgId, novo.numero, configParaOMotor(novo)).catch(() => undefined);
  }
  if (r.avisosNovos.length > 0) {
    // Um e-mail só por ligação — o aviso mais forte (saldo acabou > 100% > 80%).
    const principal = r.avisosNovos.includes(0) ? 0 : Math.max(...r.avisosNovos);
    await avisar(admin, orgId, principal, resumoDoUso(novo.plano!, r.uso, r.saldoCentavos)).catch(() => undefined);
  }
  return { noPlano: r.noPlano, doSaldo: r.doSaldo, pendente: r.semSaldo, avisos: r.avisosNovos };
}

/**
 * Recarga paga por Pix: primeiro quita o pendente, o resto vira saldo.
 * Idempotente pela sessão de pagamento.
 */
export async function creditarRecarga(
  admin: SupabaseClient,
  orgId: string,
  recarga: { sessao: string; centavos: number },
  deps: { motor?: typeof enviarConfiguracao } = {},
): Promise<{ creditado: boolean; saldoCentavos?: number; quitado?: number }> {
  const motor = deps.motor ?? enviarConfiguracao;
  const { data: org, error } = await admin.from("organizations").select("settings").eq("id", orgId).maybeSingle();
  if (error) throw new Error(error.message);
  const estado = lerEstadoDaLinha(org?.settings);
  if (!estado) return { creditado: false };
  if ((estado.recargas ?? []).includes(recarga.sessao)) return { creditado: false };
  const divida = estado.dividaCentavos ?? 0;
  const quitado = Math.min(divida, recarga.centavos);
  const curtoAntes = atendeCurto(estado);
  const novo: EstadoDaLinha = {
    ...estado,
    dividaCentavos: divida - quitado,
    saldoCentavos: (estado.saldoCentavos ?? 0) + recarga.centavos - quitado,
    recargas: [recarga.sessao, ...(estado.recargas ?? [])].slice(0, 50),
  };
  await gravarEstadoDaLinha(orgId, novo);
  if (curtoAntes && !atendeCurto(novo) && novo.status === "ativa") {
    await motor(orgId, novo.numero, configParaOMotor(novo)).catch(() => undefined);
  }
  return { creditado: true, saldoCentavos: novo.saldoCentavos, quitado };
}

/**
 * A sessão é uma recarga de saldo de ligações? O `metadata` é o que NÓS
 * gravamos ao abrir o pagamento (o corpo já passou pelo HMAC). O valor vem do
 * `amount_total` que o Stripe cobrou, não do metadata.
 */
export function recargaDoEvento(
  tipo: string,
  objeto: Record<string, unknown>,
): { orgId: string; sessao: string; centavos: number; paga: boolean } | null {
  if (tipo !== "checkout.session.completed" && tipo !== "checkout.session.async_payment_succeeded") return null;
  const meta = (objeto.metadata ?? {}) as Record<string, unknown>;
  if (meta.tipo !== "recarga_ligacoes") return null;
  const orgId = typeof meta.organization_id === "string" ? meta.organization_id : null;
  const sessao = typeof objeto.id === "string" ? objeto.id : null;
  const centavos = typeof objeto.amount_total === "number" ? objeto.amount_total : NaN;
  if (!orgId || !sessao || !Number.isFinite(centavos) || centavos <= 0) return null;
  return { orgId, sessao, centavos, paga: objeto.payment_status === "paid" };
}

// ---------------------------------------------------------------------------
// Avisos ao dono
// ---------------------------------------------------------------------------

export function textoDoAviso(aviso: number, r: ResumoDoUso): { assunto: string; titulo: string; corpo: string[]; botao: string } {
  const prox = proximoPlanoDeLigacao(r.plano.id);
  const convite = prox
    ? `Passe para o ${prox.nome}: ${prox.ligacoes} ligações de 5 minutos (${prox.minutos.toLocaleString("pt-BR")} minutos) por ${reais(prox.precoMesCentavos)}/mês — muda na hora e você só paga a diferença dos dias que faltam.`
    : "Coloque um saldo por Pix e cada minuto além do plano sai por R$ 0,60.";
  if (aviso === 80) {
    return {
      assunto: `Seu atendimento está crescendo: restam ${r.ligacoesRestantes} ligações este mês`,
      titulo: "Você já usou 80% das suas ligações",
      corpo: [
        `Ótima notícia: seus clientes estão ligando. Do plano ${r.plano.nome} restam ${r.ligacoesRestantes} ligações de 5 minutos (${r.restantes} minutos) até o fim do ciclo.`,
        convite,
        "Prefere ficar no plano? Deixe um saldo por Pix para os minutos extras e a IA segue atendendo sem parar.",
      ],
      botao: prox ? `Quero o ${prox.nome}` : "Colocar saldo",
    };
  }
  if (aviso === 100) {
    return {
      assunto: `Suas ${r.plano.ligacoes} ligações do mês acabaram — não deixe nenhum cliente sem resposta`,
      titulo: "Seu plano de ligações chegou ao fim do mês",
      corpo: [
        r.saldoCentavos >= MINUTO_EXTRA_CENTAVOS
          ? `A IA continua atendendo usando o seu saldo (${reais(r.saldoCentavos)} ≈ ${r.ligacoesNoSaldo} ligações de 5 minutos).`
          : "A IA continua atendendo, e os minutos extras ficam pendentes para a próxima recarga.",
        convite,
      ],
      botao: prox ? `Quero o ${prox.nome}` : "Colocar saldo",
    };
  }
  return {
    assunto: "Seu saldo de ligações acabou — coloque um Pix para a IA seguir atendendo",
    titulo: "Seu saldo para minutos extras acabou",
    corpo: [
      "Os minutos extras estão ficando pendentes. Se a pendência passar de R$ 30, a IA passa a atender de forma curta: só anota nome, telefone e o que a pessoa precisa.",
      `Coloque um saldo por Pix (a partir de R$ 20) ou ${prox ? `passe para o ${prox.nome}` : "fale com a gente"} e tudo volta ao normal na hora.`,
    ],
    botao: "Colocar saldo por Pix",
  };
}

function htmlDoAviso(t: ReturnType<typeof textoDoAviso>, link: string, r: ResumoDoUso): string {
  const barra = Math.min(100, r.porcento);
  return `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#faf9f6;font-family:Arial,Helvetica,sans-serif;color:#1c1b19">
<div style="max-width:560px;margin:0 auto;padding:32px 20px">
<p style="font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#6b6760;margin:0 0 12px">Atenza · Ligações com IA</p>
<h1 style="font-size:24px;line-height:1.25;margin:0 0 16px">${t.titulo}</h1>
<div style="background:#ece9e2;border-radius:8px;height:12px;overflow:hidden;margin:0 0 6px"><div style="background:${barra >= 100 ? "#c8552e" : "#15756e"};height:12px;width:${barra}%"></div></div>
<p style="font-size:13px;color:#6b6760;margin:0 0 20px">${r.usados} de ${r.plano.minutos} minutos · ${r.ligacoesUsadas} de ${r.plano.ligacoes} ligações de 5 min</p>
${t.corpo.map((c) => `<p style="font-size:16px;line-height:1.55;margin:0 0 14px">${c}</p>`).join("")}
<p style="margin:24px 0"><a href="${link}" style="background:#1c1b19;color:#fff;text-decoration:none;padding:14px 22px;border-radius:8px;font-weight:bold;display:inline-block">${t.botao}</a></p>
<p style="font-size:12px;color:#6b6760;margin:24px 0 0">Ninguém é cortado no meio da ligação: cada ligação gasta os minutos que durou.</p>
</div></body></html>`;
}

export async function avisarDono(admin: SupabaseClient, orgId: string, aviso: number, r: ResumoDoUso): Promise<void> {
  const { data: membros } = await admin
    .from("user_organizations")
    .select("user_id, role, revoked_at")
    .eq("organization_id", orgId)
    .in("role", ["owner", "admin"]);
  const ids = ((membros ?? []) as Array<{ user_id: string; revoked_at: string | null }>).filter((m) => !m.revoked_at).map((m) => m.user_id);
  const emails: string[] = [];
  for (const id of ids.slice(0, 5)) {
    const { data } = await admin.auth.admin.getUserById(id);
    const e = data?.user?.email;
    if (e) emails.push(e);
  }
  if (emails.length === 0) return;
  const base = (env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "");
  const link = `${base}/app/settings/ligacoes-ia`;
  const t = textoDoAviso(aviso, r);
  await sendEmail({
    to: emails,
    subject: t.assunto,
    html: htmlDoAviso(t, link, r),
    text: [t.titulo, "", ...t.corpo, "", `${t.botao}: ${link}`].join("\n"),
    fromName: "Atenza",
    tags: [{ name: "tipo", value: `ligacoes_aviso_${aviso}` }],
  });
}

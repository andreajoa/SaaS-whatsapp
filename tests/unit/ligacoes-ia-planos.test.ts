import { describe, expect, it, vi } from "vitest";

const bancoDaVez = vi.hoisted(() => ({ atual: null as unknown }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => bancoDaVez.atual }));

import { contarLigacao, creditarRecarga, recargaDoEvento, textoDoAviso } from "@/lib/ligacoes-ia/consumo";
import { configParaOMotor, lerEstadoDaLinha, type EstadoDaLinha } from "@/lib/ligacoes-ia/ligacoes";
import {
  PLANOS_DE_LIGACAO,
  RECADO_ATENDIMENTO_CURTO,
  cicloVazio,
  consumirMinutos,
  proximoPlanoDeLigacao,
  resumoDoUso,
  usoDoCicloAtual,
} from "@/lib/ligacoes-ia/modos";
import { podeTrocar, validarRecarga } from "@/lib/ligacoes-ia/plano";

const ATE = "2027-01-16T00:00:00.000Z";
const ORG = "11111111-1111-4111-8111-111111111111";

describe("planos de ligação", () => {
  it("Starter, Pro e Crew prometem minutos que viram ligações de 5 min", () => {
    for (const p of Object.values(PLANOS_DE_LIGACAO)) expect(p.minutos).toBe(p.ligacoes * 5);
    expect(PLANOS_DE_LIGACAO.starter).toMatchObject({ minutos: 500, ligacoes: 100, precoMesCentavos: 24700 });
    expect(PLANOS_DE_LIGACAO.pro).toMatchObject({ minutos: 2000, ligacoes: 400, precoMesCentavos: 74700 });
    expect(PLANOS_DE_LIGACAO.crew).toMatchObject({ minutos: 5000, ligacoes: 1000, precoMesCentavos: 149700 });
    expect(proximoPlanoDeLigacao("starter")?.id).toBe("pro");
    expect(proximoPlanoDeLigacao("crew")).toBeNull();
  });

  it("dá lucro com o plano usado até o fim: folgado no custo medido, positivo no pior caso", () => {
    for (const p of Object.values(PLANOS_DE_LIGACAO)) {
      const liquido = p.precoMesCentavos * 0.96; // taxa do Stripe
      expect(liquido).toBeGreaterThan(p.minutos * 0.024 * 6.2 * 100 * 1.8); // medido: US$ 0,024/min
      expect(liquido).toBeGreaterThan(p.minutos * 0.045 * 6.2 * 100); // teto estimado do Brasil
    }
  });

  it("uma ligação de 40 minutos conta como 8 e nunca é cortada", () => {
    const r = consumirMinutos("starter", cicloVazio(ATE), 0, { id: "a", minutos: 40, quem: "ia" });
    const u = resumoDoUso("starter", r.uso, r.saldoCentavos);
    expect(r.noPlano).toBe(40);
    expect(u.ligacoesUsadas).toBe(8);
    expect(u.ligacoesRestantes).toBe(92);
    expect(u.restantes).toBe(460);
  });

  it("a mesma ligação não conta duas vezes", () => {
    const r1 = consumirMinutos("starter", cicloVazio(ATE), 0, { id: "a", minutos: 3, quem: "ia" });
    const r2 = consumirMinutos("starter", r1.uso, 0, { id: "a", minutos: 3, quem: "ia" });
    expect(r2.repetida).toBe(true);
    expect(r2.uso.minutosIa).toBe(3);
  });

  it("avisa aos 80%, aos 100% e quando o saldo acaba — uma vez cada", () => {
    let uso = cicloVazio(ATE);
    let r = consumirMinutos("starter", uso, 0, { id: "1", minutos: 399, quem: "ia" });
    expect(r.avisosNovos).toEqual([]);
    r = consumirMinutos("starter", r.uso, 0, { id: "2", minutos: 1, quem: "dono" });
    expect(r.avisosNovos).toEqual([80]);
    r = consumirMinutos("starter", r.uso, 0, { id: "3", minutos: 5, quem: "ia" });
    expect(r.avisosNovos).toEqual([]);
    // 95 min restantes; ligação de 100 com R$ 1,80 de saldo = 3 min pagos, 2 pendentes.
    r = consumirMinutos("starter", r.uso, 180, { id: "4", minutos: 100, quem: "ia" });
    expect(r).toMatchObject({ noPlano: 95, doSaldo: 3, semSaldo: 2, saldoCentavos: 0 });
    expect(r.avisosNovos).toEqual([100, 0]);
    uso = r.uso;
    r = consumirMinutos("starter", uso, 0, { id: "5", minutos: 2, quem: "ia" });
    expect(r.avisosNovos).toEqual([]);
    expect(resumoDoUso("starter", r.uso, 0).faixa).toBe("sem_saldo");
  });

  it("ciclo novo zera o contador", () => {
    const r = consumirMinutos("pro", cicloVazio(ATE), 0, { id: "a", minutos: 10, quem: "ia" });
    expect(usoDoCicloAtual(r.uso, ATE).minutosIa).toBe(10);
    expect(usoDoCicloAtual(r.uso, "2027-02-16T00:00:00.000Z").minutosIa).toBe(0);
    expect(usoDoCicloAtual(null, ATE)).toEqual(cicloVazio(ATE));
  });

  it("aviso convidativo oferece o próximo plano com preço e ligações", () => {
    const u = resumoDoUso("starter", { ...cicloVazio(ATE), minutosIa: 420 }, 0);
    const a = textoDoAviso(80, u);
    expect(a.assunto).toContain("restam 16 ligações");
    expect(a.corpo.join(" ")).toContain("Pro: 400 ligações");
    expect(a.corpo.join(" ")).toContain("R$ 747,00");
    expect(a.botao).toBe("Quero o Pro");
    expect(textoDoAviso(0, u).botao).toBe("Colocar saldo por Pix");
  });

  it("só sobe de plano; recarga entre R$ 20 e R$ 2.000", () => {
    expect(podeTrocar(null, "starter")).toBe(true);
    expect(podeTrocar("starter", "pro")).toBe(true);
    expect(podeTrocar("pro", "starter")).toBe(false);
    expect(podeTrocar("pro", "pro")).toBe(false);
    expect(validarRecarga(100)).toBe(10000);
    expect(validarRecarga("50")).toBe(5000);
    expect(validarRecarga(10)).toBeNull();
    expect(validarRecarga(5000)).toBeNull();
  });
});

describe("recarga pelo webhook", () => {
  const sessao = { id: "cs_1", amount_total: 10000, payment_status: "paid", metadata: { tipo: "recarga_ligacoes", organization_id: ORG } };
  it("reconhece a recarga e usa o valor cobrado", () => {
    expect(recargaDoEvento("checkout.session.completed", sessao)).toEqual({ orgId: ORG, sessao: "cs_1", centavos: 10000, paga: true });
    expect(recargaDoEvento("checkout.session.completed", { ...sessao, payment_status: "unpaid" })?.paga).toBe(false);
    expect(recargaDoEvento("checkout.session.async_payment_succeeded", sessao)?.paga).toBe(true);
    expect(recargaDoEvento("checkout.session.completed", { ...sessao, metadata: {} })).toBeNull();
    expect(recargaDoEvento("invoice.paid", sessao)).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Contagem e recarga contra um banco em memória
// ---------------------------------------------------------------------------

function bancoDe(linha: EstadoDaLinha) {
  const estado = { settings: { ligacoes_ia: linha } as Record<string, unknown> };
  const from = (tabela: string) => {
    const chain: Record<string, unknown> = {
      select: () => chain,
      eq: () => chain,
      in: () => chain,
      maybeSingle: () => Promise.resolve({ data: tabela === "organizations" ? { settings: estado.settings } : null, error: null }),
      update: (dados: { settings: Record<string, unknown> }) => {
        estado.settings = dados.settings;
        return { eq: () => Promise.resolve({ error: null }) };
      },
    };
    return chain;
  };
  return { from, estado };
}

const LINHA: EstadoDaLinha = {
  status: "ativa",
  tipo: "empresa",
  ddd: "11",
  numero: "+551141182109",
  pedidoId: "ped-1",
  grupoId: "grp-1",
  motivo: null,
  enviadoEm: "2026-12-11T10:00:00Z",
  ativadaEm: "2026-12-12T10:00:00Z",
  precoAceitoEm: "2026-12-11T10:00:00Z",
  itensDaAssinatura: ["si_plano"],
  plano: "starter",
  itemDoPlano: "si_plano",
  saldoCentavos: 0,
};

describe("contarLigacao / creditarRecarga", () => {
  it("passa do limite sem saldo → atende curto; recarga quita e volta ao normal", async () => {
    const b = bancoDe({ ...LINHA, consumo: { ...cicloVazio("x"), minutosIa: 0 } });
    bancoDaVez.atual = b;
    const avisar = vi.fn(async () => undefined);
    const motor = vi.fn(async () => ({ ok: true }));
    // 500 do plano + 60 extras sem saldo = R$ 36 pendentes (> R$ 30).
    const r = await contarLigacao(b as never, ORG, { id: "c1", segundos: 560 * 60, quem: "ia" }, { avisar, motor: motor as never });
    expect(r).toMatchObject({ noPlano: 500, doSaldo: 0, pendente: 60 });
    expect(avisar).toHaveBeenCalledTimes(1);
    expect((avisar.mock.calls[0] as unknown[])[2]).toBe(0);
    const depois = lerEstadoDaLinha(b.estado.settings)!;
    expect(depois.dividaCentavos).toBe(3600);
    expect(motor).toHaveBeenCalledTimes(1);
    expect(configParaOMotor(depois).especial?.recado).toBe(RECADO_ATENDIMENTO_CURTO);

    const c = await creditarRecarga(b as never, ORG, { sessao: "cs_9", centavos: 10000 }, { motor: motor as never });
    expect(c).toMatchObject({ creditado: true, quitado: 3600, saldoCentavos: 6400 });
    expect(motor).toHaveBeenCalledTimes(2);
    expect(configParaOMotor(lerEstadoDaLinha(b.estado.settings)!).especial).toBeNull();
    // A mesma recarga não entra duas vezes.
    expect((await creditarRecarga(b as never, ORG, { sessao: "cs_9", centavos: 10000 })).creditado).toBe(false);
  });

  it("linha sem plano não conta (segue no preço antigo)", async () => {
    const b = bancoDe({ ...LINHA, plano: null });
    bancoDaVez.atual = b;
    expect((await contarLigacao(b as never, ORG, { id: "c1", segundos: 60, quem: "ia" })).ignorada).toBe("sem_plano");
  });

  it("o recado do dono tem prioridade sobre o atendimento curto", () => {
    const especial = { recado: "Luto", inicio: "2026-12-01T00:00:00Z", fim: "2099-01-01T00:00:00Z" };
    expect(configParaOMotor({ ...LINHA, dividaCentavos: 9000, especial }).especial?.recado).toBe("Luto");
  });
});

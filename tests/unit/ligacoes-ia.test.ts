import { afterEach, describe, expect, it, vi } from "vitest";

const bancoDaVez = vi.hoisted(() => ({ atual: null as unknown }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => bancoDaVez.atual }));

import { verificarPedidos } from "@/lib/ligacoes-ia/ativar";
import {
  codigosDeDesvio,
  lerEstadoDaLinha,
  minutosCobrados,
  numeroLegivel,
  telefoneDeQuemLigou,
  transcricaoDaLigacao,
  type EstadoDaLinha,
} from "@/lib/ligacoes-ia/ligacoes";
import { registrarLigacao } from "@/lib/ligacoes-ia/registrar";

const ORG = "11111111-1111-4111-8111-111111111111";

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
  itensDaAssinatura: [],
};

describe("regras da linha", () => {
  it("número legível e códigos de desvio com DDD, sem +55", () => {
    expect(numeroLegivel("+551141182109")).toBe("(11) 4118-2109");
    expect(numeroLegivel("+5511941182109")).toBe("(11) 94118-2109");
    const c = codigosDeDesvio("+551141182109");
    expect(c[0]).toEqual({ quando: "Quando você não atender", ligar: "**61*1141182109#", desligar: "##61#" });
    expect(c.map((x) => x.ligar)).toEqual(["**61*1141182109#", "**67*1141182109#", "**62*1141182109#", "**21*1141182109#"]);
  });
  it("minuto cobrado arredonda para cima, mínimo 1", () => {
    expect(minutosCobrados(0)).toBe(1);
    expect(minutosCobrados(60)).toBe(1);
    expect(minutosCobrados(61)).toBe(2);
  });
  it("telefone de quem ligou: oculto vira null", () => {
    expect(telefoneDeQuemLigou("+5511988887777")).toBe("+5511988887777");
    expect(telefoneDeQuemLigou("anonymous")).toBeNull();
    expect(telefoneDeQuemLigou("")).toBeNull();
  });
  it("estado só vale com status, número e pedido", () => {
    expect(lerEstadoDaLinha({ ligacoes_ia: LINHA })?.status).toBe("ativa");
    expect(lerEstadoDaLinha({ ligacoes_ia: { status: "ativa" } })).toBeNull();
    expect(lerEstadoDaLinha(null)).toBeNull();
  });
  it("transcrição diz quem falou e pula fala vazia", () => {
    expect(
      transcricaoDaLigacao([
        { role: "assistant", text: "Olá, em que posso ajudar?" },
        { role: "user", text: "  quero um orçamento " },
        { role: "user", text: "   " },
      ]),
    ).toBe("IA: Olá, em que posso ajudar?\nCliente: quero um orçamento");
  });
});

/** Banco de mentira: cada tabela devolve o que o teste mandou; escritas ficam registradas. */
function bancoFalso(tabelas: Record<string, unknown>) {
  const escritas: Array<{ tabela: string; tipo: string; dados: unknown }> = [];
  const from = (tabela: string) => {
    let resultado: unknown = tabelas[tabela] ?? null;
    let escrita = false;
    const chain: Record<string, unknown> = new Proxy(
      {},
      {
        get(_t, prop: string) {
          if (prop === "then") {
            const valor = Array.isArray(resultado) && !escrita ? resultado : resultado;
            return (ok: (v: unknown) => void) => ok({ data: valor, error: null });
          }
          if (prop === "insert" || prop === "update") {
            return (dados: unknown) => {
              escrita = true;
              escritas.push({ tabela, tipo: prop, dados });
              if (prop === "insert" && tabela === "contacts") resultado = { id: "contato-novo" };
              return chain;
            };
          }
          if (prop === "maybeSingle" || prop === "single") {
            return () => {
              const v = Array.isArray(resultado) ? (resultado[0] ?? null) : resultado;
              return Promise.resolve({ data: v, error: null });
            };
          }
          return () => chain;
        },
      },
    );
    return chain;
  };
  const admin = { from } as never;
  bancoDaVez.atual = admin;
  return { admin, escritas };
}

describe("ligação terminada", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("linha que não está ativa: ignora sem cobrar", async () => {
    const { admin, escritas } = bancoFalso({
      organizations: { id: ORG, settings: { ligacoes_ia: { ...LINHA, status: "em_analise" } }, locale: "pt-BR" },
    });
    const lancar = vi.fn();
    const r = await registrarLigacao(
      admin,
      { orgId: ORG, callId: "c1", from: "+5511988887777", to: LINHA.numero, durationSeconds: 30, outcome: null, transcript: [], endedAt: "2026-12-12T12:00:00Z" },
      { lancar },
    );
    expect(r.ignorada).toBe("linha_nao_ativa");
    expect(lancar).not.toHaveBeenCalled();
    expect(escritas).toHaveLength(0);
  });

  it("cria o contato, anota na conversa, avisa o dono e cobra os minutos uma vez por ligação", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_x");
    const { admin, escritas } = bancoFalso({
      organizations: {
        id: ORG,
        settings: { ligacoes_ia: LINHA, resumo_whatsapp: { ativo: true, numero: "11999998888" } },
        locale: "pt-BR",
      },
      contacts: null,
      conversations: { id: "conv-1" },
      crm_leads: null,
      org_subscriptions: { stripe_customer_id: "cus_1" },
    });
    const gerar = vi.fn(async () => ({
      nome: "Maria",
      o_que_queria: "orçamento de limpeza",
      dados_importantes: [],
      proximo_passo: "retornar amanhã",
      urgente: false,
    }));
    const enviar = vi.fn(async (_e: unknown) => ({ ok: true as const }));
    const lancar = vi.fn(async (_p: unknown) => undefined);
    const r = await registrarLigacao(
      admin,
      {
        orgId: ORG,
        callId: "call-9",
        from: "+5511988887777",
        to: LINHA.numero,
        durationSeconds: 95,
        outcome: "lead",
        transcript: [
          { role: "assistant", text: "Olá!" },
          { role: "user", text: "Sou a Maria, quero um orçamento" },
        ],
        endedAt: "2026-12-12T12:00:00Z",
      },
      { gerar, enviar, lancar },
    );
    expect(r.falhas).toEqual([]);
    expect(r.contactId).toBe("contato-novo");
    const contato = escritas.find((e) => e.tabela === "contacts" && e.tipo === "insert");
    expect(contato?.dados).toMatchObject({ phone_number: "+5511988887777", name: "Maria", source: "ligacao_ia" });
    const nota = escritas.find((e) => e.tabela === "conversation_notes");
    expect(String((nota?.dados as { body: string }).body)).toContain("Cliente: Maria");
    expect(enviar.mock.calls[0]?.[0]).toMatchObject({ numeroDoDono: "+5511999998888", tipo: "ligacao", conversationId: "contato-novo" });
    expect(lancar).toHaveBeenCalledWith({ evento: "atenza_minutos", customerId: "cus_1", valor: 2, identificador: "ligacao-call-9" });
    expect(r.enviadaAoDono).toBe(true);
  });
});

describe("pedido de número em análise", () => {
  it("aprovado: entra na assinatura, a IA recebe o conhecimento e a linha fica ativa", async () => {
    const { admin, escritas } = bancoFalso({
      organizations: [{ id: ORG, settings: { ligacoes_ia: { ...LINHA, status: "em_analise", ativadaEm: null } } }],
      ai_chunks: [{ content: "Limpamos sofás em São Paulo.", metadata: { source_type: "site", url: "https://x.com" } }],
    });
    const status = vi.fn(async () => ({ ok: true, status: "success", numero: "+551141182109" }));
    const cobrar = vi.fn(async () => ["si_num", "si_min"]);
    const ensinar = vi.fn(async (_o: string, _i: unknown) => ({ ok: true }));
    const r = await verificarPedidos(admin, { status, cobrar, ensinar });
    expect(r).toMatchObject({ emAnalise: 1, ativadas: 1, recusadas: 0, falhas: [] });
    expect(ensinar.mock.calls[0]?.[1]).toEqual([
      { category: "website", title: "Informação 1", content: "Limpamos sofás em São Paulo.", sourceUrl: "https://x.com" },
    ]);
    const gravado = escritas.find((e) => e.tabela === "organizations" && e.tipo === "update")?.dados as {
      settings: { ligacoes_ia: EstadoDaLinha };
    };
    expect(gravado.settings.ligacoes_ia).toMatchObject({ status: "ativa", itensDaAssinatura: ["si_num", "si_min"] });
  });

  it("recusado: guarda o motivo e não cobra", async () => {
    const { admin, escritas } = bancoFalso({
      organizations: [{ id: ORG, settings: { ligacoes_ia: { ...LINHA, status: "em_analise" } } }],
    });
    const cobrar = vi.fn();
    const r = await verificarPedidos(admin, {
      status: vi.fn(async () => ({ ok: true, status: "failure", requisitos: "Comprovante ilegível" })),
      cobrar,
    });
    expect(r.recusadas).toBe(1);
    expect(cobrar).not.toHaveBeenCalled();
    const gravado = escritas.find((e) => e.tipo === "update")?.dados as { settings: { ligacoes_ia: EstadoDaLinha } };
    expect(gravado.settings.ligacoes_ia).toMatchObject({ status: "recusada", motivo: "Comprovante ilegível" });
  });

  it("ainda em análise: não mexe em nada", async () => {
    const { admin, escritas } = bancoFalso({
      organizations: [{ id: ORG, settings: { ligacoes_ia: { ...LINHA, status: "em_analise" } } }],
    });
    const r = await verificarPedidos(admin, { status: vi.fn(async () => ({ ok: true, status: "pending" })) });
    expect(r).toMatchObject({ emAnalise: 1, ativadas: 0, recusadas: 0 });
    expect(escritas).toHaveLength(0);
  });
});

describe("configuração que vai para o motor de voz", () => {
  it("só o número novo faz o motor tocar o celular; no desvio quem toca é a operadora", async () => {
    const { configParaOMotor } = await import("@/lib/ligacoes-ia/ligacoes");
    const novo = { ...LINHA, uso: "so_numero" as const, modo: "toca_primeiro" as const, celular: "+5511999998888", segundos: 15 as const };
    expect(configParaOMotor(novo).roteamento).toEqual({ modo: "toca_primeiro", celular: "+5511999998888", segundos: 15 });
    expect(configParaOMotor({ ...novo, uso: "desvio" }).roteamento.modo).toBe("ia");
    expect(configParaOMotor({ ...novo, modo: "ia_atende_tudo" }).roteamento.modo).toBe("ia");
  });

  it("atendimento especial que já terminou não vai para o motor", async () => {
    const { configParaOMotor } = await import("@/lib/ligacoes-ia/ligacoes");
    const velho = { recado: "x", inicio: "2020-01-01T00:00:00Z", fim: "2020-01-02T00:00:00Z" };
    expect(configParaOMotor({ ...LINHA, especial: velho }).especial).toBeNull();
    const futuro = { recado: "x", inicio: "2099-01-01T00:00:00Z", fim: "2099-01-02T00:00:00Z" };
    expect(configParaOMotor({ ...LINHA, especial: futuro }).especial).toEqual(futuro);
  });

  it("estado antigo (sem os campos novos) continua lido como desvio, sem modo escolhido", () => {
    const e = lerEstadoDaLinha({ ligacoes_ia: LINHA });
    expect(e?.uso).toBe("desvio");
    expect(e?.modo).toBeNull();
    expect(e?.segundos).toBe(20);
    expect(e?.especial).toBeNull();
  });
});

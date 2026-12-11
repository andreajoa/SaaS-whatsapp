import { afterEach, describe, expect, it, vi } from "vitest";

import { enviarResumoNoWhatsApp, linhaDeTemplate } from "@/lib/channels/resumo-do-dono";
import {
  AUTOR_DA_NOTA,
  lerConfigDoResumo,
  normalizarNumeroDoDono,
  notaDoResumo,
  rodarResumos,
  transcricao,
  type Resumo,
} from "@/lib/resumo/resumo-do-atendimento";

const RESUMO: Resumo = {
  nome: "João",
  o_que_queria: "orçamento de limpeza de sofá\npara sábado",
  dados_importantes: ["sofá de 3 lugares", "Bairro Centro"],
  proximo_passo: "ligar para confirmar o horário",
  urgente: false,
};

describe("número do dono", () => {
  it("aceita o jeito brasileiro e o internacional", () => {
    expect(normalizarNumeroDoDono("(11) 99999-8888")).toBe("+5511999998888");
    expect(normalizarNumeroDoDono("5511999998888")).toBe("+5511999998888");
    expect(normalizarNumeroDoDono("+52 55 1234 5678")).toBe("+525512345678");
    expect(normalizarNumeroDoDono("123")).toBeNull();
  });
  it("config só vale ligada e com número bom", () => {
    expect(lerConfigDoResumo({ resumo_whatsapp: { ativo: true, numero: "11999998888" } })).toEqual({
      ativo: true,
      numero: "+5511999998888",
    });
    expect(lerConfigDoResumo({ resumo_whatsapp: { ativo: false, numero: "11999998888" } })).toBeNull();
    expect(lerConfigDoResumo({ resumo_whatsapp: { ativo: true, numero: "x" } })).toBeNull();
    expect(lerConfigDoResumo(null)).toBeNull();
  });
});

describe("texto", () => {
  it("transcrição usa o áudio transcrito e diz quem falou", () => {
    const t = transcricao([
      { direction: "inbound", body: null, media_derived_text: "quero um orçamento", type: "audio", sent_via: "x", created_at: "" },
      { direction: "outbound", body: "Claro! Para quando?", media_derived_text: null, type: "text", sent_via: "ai", created_at: "" },
      { direction: "outbound", body: "Oi, aqui é o dono", media_derived_text: null, type: "text", sent_via: "external_device", created_at: "" },
    ]);
    expect(t).toBe("Cliente: quero um orçamento\nIA: Claro! Para quando?\nAtendente: Oi, aqui é o dono");
  });
  it("variável de template sem quebra de linha e com teto", () => {
    expect(linhaDeTemplate("a\nb\tc")).toBe("a b c");
    expect(linhaDeTemplate("x".repeat(300), 10)).toHaveLength(10);
    expect(linhaDeTemplate("   ")).toBe("-");
  });
  it("nota interna em português traz os dados", () => {
    const n = notaDoResumo(RESUMO, "+5511988887777", "pt-BR");
    expect(n).toContain("Cliente: João");
    expect(n).toContain("Telefone: +5511988887777");
    expect(n).toContain("Dados: sofá de 3 lugares; Bairro Centro");
    expect(n).toContain("Próximo passo: ligar para confirmar o horário");
  });
});

describe("envio pelo número do Atenza", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });
  it("sem a linha configurada, não tenta enviar", async () => {
    vi.stubEnv("ZERNIO_API_KEY", "");
    const f = vi.fn();
    const r = await enviarResumoNoWhatsApp(
      { numeroDoDono: "+5511999998888", idioma: "pt-BR", resumo: RESUMO, telefoneDoCliente: "+55", conversationId: "c1" },
      { fetch: f as unknown as typeof fetch },
    );
    expect(r).toEqual({ ok: false, motivo: "linha_do_atenza_nao_configurada" });
    expect(f).not.toHaveBeenCalled();
  });
  it("manda o template com as 5 variáveis na ordem e o número só com dígitos", async () => {
    vi.stubEnv("ZERNIO_API_KEY", "k");
    vi.stubEnv("ATENZA_LINHA_ZERNIO_ACCOUNT_ID", "acc");
    const f = vi.fn(async () => new Response("{}", { status: 200 }));
    const r = await enviarResumoNoWhatsApp(
      { numeroDoDono: "+5511999998888", idioma: "es", resumo: { ...RESUMO, urgente: true }, telefoneDoCliente: "+5511988887777", conversationId: "c1" },
      { fetch: f as unknown as typeof fetch },
    );
    expect(r).toEqual({ ok: true });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://zernio.com/api/v1/inbox/conversations");
    const corpo = JSON.parse(String(init.body));
    expect(corpo).toMatchObject({
      accountId: "acc",
      participantId: "5511999998888",
      templateName: "resumo_atendimento_ia",
      templateLanguage: "es",
    });
    expect(corpo.templateParams).toEqual([
      "URGENTE · João",
      "+5511988887777",
      "orçamento de limpeza de sofá para sábado",
      "ligar para confirmar o horário",
      "c1",
    ]);
  });
});

/** Banco de mentira só com o que a rodada lê e escreve. */
function bancoFalso(dados: {
  orgs: unknown[];
  convs: unknown[];
  notas?: unknown[];
  msgs: unknown[];
  contato?: unknown;
}) {
  const inseridas: unknown[] = [];
  const consulta = (tabela: string) => {
    const q: Record<string, unknown> = {};
    const chain = new Proxy(q, {
      get(_t, prop: string) {
        if (prop === "then") {
          const resultado =
            tabela === "organizations"
              ? dados.orgs
              : tabela === "conversations"
                ? dados.convs
                : tabela === "conversation_notes"
                  ? (dados.notas ?? [])
                  : tabela === "messages"
                    ? dados.msgs
                    : [];
          return (ok: (v: unknown) => unknown) => ok({ data: resultado, error: null });
        }
        if (prop === "maybeSingle") return async () => ({ data: dados.contato ?? null, error: null });
        if (prop === "insert")
          return async (row: unknown) => {
            inseridas.push(row);
            return { error: null };
          };
        return () => chain;
      },
    });
    return chain;
  };
  return { admin: { from: consulta } as never, inseridas };
}

describe("rodada", () => {
  const agora = new Date("2026-12-11T20:00:00Z");
  const org = { id: "org1", locale: "pt-BR", settings: { resumo_whatsapp: { ativo: true, numero: "11999998888" } } };
  const conv = { id: "c1", contact_id: "k1", last_message_at: "2026-12-11T19:30:00Z" };
  const msgsComIA = [
    { direction: "outbound", body: "Posso ajudar?", media_derived_text: null, type: "text", sent_via: "ai", created_at: "2" },
    { direction: "inbound", body: "quero orçamento", media_derived_text: null, type: "text", sent_via: "x", created_at: "1" },
  ];

  it("resume, grava a nota e manda ao dono", async () => {
    const { admin, inseridas } = bancoFalso({ orgs: [org], convs: [conv], msgs: msgsComIA, contato: { phone: "+5511988887777", name: "João Silva" } });
    const gerar = vi.fn(async () => ({ ...RESUMO, nome: "Não informou" }));
    const enviar = vi.fn(async (_e: unknown) => ({ ok: true as const }));
    const r = await rodarResumos(admin, agora, { gerar, enviar });
    expect(r).toMatchObject({ organizacoes: 1, candidatas: 1, resumidas: 1, enviadas: 1, falhas: [] });
    expect(inseridas).toHaveLength(1);
    expect(inseridas[0]).toMatchObject({ conversation_id: "c1", created_by_name: AUTOR_DA_NOTA });
    expect(String((inseridas[0] as { body: string }).body)).toContain("Cliente: João Silva");
    expect(enviar.mock.calls[0]?.[0]).toMatchObject({ numeroDoDono: "+5511999998888", telefoneDoCliente: "+5511988887777" });
  });

  it("não resume de novo quando já existe nota depois da última mensagem", async () => {
    const { admin } = bancoFalso({ orgs: [org], convs: [conv], notas: [{ id: "n1" }], msgs: msgsComIA });
    const gerar = vi.fn();
    const r = await rodarResumos(admin, agora, { gerar, enviar: vi.fn() });
    expect(r.candidatas).toBe(0);
    expect(gerar).not.toHaveBeenCalled();
  });

  it("conversa que a IA não atendeu não vira resumo", async () => {
    const { admin } = bancoFalso({
      orgs: [org],
      convs: [conv],
      msgs: [{ direction: "inbound", body: "oi", media_derived_text: null, type: "text", sent_via: "x", created_at: "1" }],
    });
    const gerar = vi.fn();
    const r = await rodarResumos(admin, agora, { gerar, enviar: vi.fn() });
    expect(r.candidatas).toBe(0);
    expect(gerar).not.toHaveBeenCalled();
  });

  it("organização com o resumo desligado é ignorada", async () => {
    const { admin } = bancoFalso({
      orgs: [{ ...org, settings: { resumo_whatsapp: { ativo: false, numero: "11999998888" } } }],
      convs: [conv],
      msgs: msgsComIA,
    });
    const r = await rodarResumos(admin, agora, { gerar: vi.fn(), enviar: vi.fn() });
    expect(r.organizacoes).toBe(0);
  });
});

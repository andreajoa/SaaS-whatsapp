/**
 * A IA do telefone GRAVA a ligação (o dono ouve na ficha) e MARCA horário na
 * agenda do Atenza — o que a página de vendas promete desde 16/12/2026.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { SupabaseClient } from "@supabase/supabase-js";

import { LigacoesDaIA } from "@/components/contacts/LigacoesDaIA";
import { agendaNaLigacao, pedidoDaAgenda, telefoneParaAgenda } from "@/lib/ligacoes-ia/agenda-na-ligacao";
import { enderecoDaGravacao, ligacoesDoContato } from "@/lib/ligacoes-ia/historico";

afterEach(() => cleanup());

const ORG = "11111111-2222-4333-8444-555555555555";
const CONTATO = "99999999-2222-4333-8444-555555555555";
const GRAVACAO = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const LINHA_ATIVA = { ligacoes_ia: { status: "ativa", numero: "+551133334444", pedidoId: "p1" } };

const registro = (over: Record<string, unknown> = {}) => ({
  em: "2026-12-16T14:00:00.000Z",
  duracao_s: 90,
  nome: "Marta",
  o_que_queria: "Marcar avaliação",
  transcricao: "IA: Olá\nCliente: Quero marcar",
  ...over,
});

describe("áudio da ligação na ficha", () => {
  it("lê o id da gravação e descarta o que não é id", () => {
    expect(ligacoesDoContato({ ligacoes_ia: [registro({ gravacao: GRAVACAO })] })[0]!.gravacao).toBe(GRAVACAO);
    expect(ligacoesDoContato({ ligacoes_ia: [registro({ gravacao: "../../x" })] })[0]!.gravacao).toBeNull();
    expect(ligacoesDoContato({ ligacoes_ia: [registro()] })[0]!.gravacao).toBeNull();
  });

  it("mostra o player apontando para o Atenza, nunca para o motor", () => {
    render(<LigacoesDaIA sourceMetadata={{ ligacoes_ia: [registro({ gravacao: GRAVACAO })] }} contactId={CONTATO} />);
    const audio = screen.getByTestId("audio-da-ligacao") as HTMLAudioElement;
    expect(audio.getAttribute("src")).toBe(enderecoDaGravacao(CONTATO, GRAVACAO));
    expect(audio.getAttribute("src")).toMatch(/^\/api\/v1\/ligacoes-ia\/gravacao\?/);
    expect(audio.getAttribute("preload")).toBe("none");
    expect(screen.getByText("Ouvir a ligação")).toBeTruthy();
  });

  it("áudio que ainda não chegou vira aviso, não player quebrado", () => {
    render(<LigacoesDaIA sourceMetadata={{ ligacoes_ia: [registro({ gravacao: GRAVACAO })] }} contactId={CONTATO} />);
    fireEvent.error(screen.getByTestId("audio-da-ligacao"));
    expect(screen.queryByTestId("audio-da-ligacao")).toBeNull();
    expect(screen.getByText(/ainda não está disponível/)).toBeTruthy();
  });

  it("ligação sem gravação (anteriores a 16/12) não mostra player", () => {
    render(<LigacoesDaIA sourceMetadata={{ ligacoes_ia: [registro()] }} contactId={CONTATO} />);
    expect(screen.queryByTestId("audio-da-ligacao")).toBeNull();
  });
});

/** Supabase de mentira: só o que a agenda da ligação usa. */
function adminFalso(opts: { settings?: unknown; contatoExistente?: Record<string, unknown> | null } = {}) {
  const inseridos: Record<string, unknown>[] = [];
  const atualizados: Record<string, unknown>[] = [];
  const admin = {
    from(tabela: string) {
      let modo: "select" | "insert" | "update" = "select";
      let carga: Record<string, unknown> = {};
      const q = {
        select: () => q,
        eq: () => q,
        is: () => q,
        limit: () => q,
        insert: (v: Record<string, unknown>) => {
          modo = "insert";
          carga = v;
          inseridos.push(v);
          return q;
        },
        update: (v: Record<string, unknown>) => {
          modo = "update";
          carga = v;
          atualizados.push(v);
          return q;
        },
        maybeSingle: async () => {
          if (tabela === "organizations") return { data: { settings: opts.settings ?? LINHA_ATIVA }, error: null };
          return { data: opts.contatoExistente ?? null, error: null };
        },
        single: async () => ({ data: modo === "insert" ? { id: CONTATO, ...carga } : null, error: null }),
        then: (r: (v: unknown) => unknown) => Promise.resolve({ data: null, error: null }).then(r),
      };
      return q;
    },
  };
  return { admin: admin as unknown as SupabaseClient, inseridos, atualizados };
}

describe("agenda na ligação", () => {
  it("número ditado sem DDI é do Brasil", () => {
    expect(telefoneParaAgenda("(11) 98888-7777")).toBe("+5511988887777");
    expect(telefoneParaAgenda("+55 11 98888-7777")).toBe("+5511988887777");
    expect(telefoneParaAgenda("123")).toBeNull();
    // O número da ligação já vem com DDI: americano de 11 dígitos não vira brasileiro.
    expect(telefoneParaAgenda("+13155970553")).toBe("+13155970553");
  });

  it("linha que não está ativa não abre a agenda", async () => {
    const { admin } = adminFalso({ settings: {} });
    const r = await agendaNaLigacao(admin, { orgId: ORG, acao: "atendimentos" }, "req");
    expect(r.ok).toBe(false);
  });

  it("horários: só o que se fala ao telefone, e agenda não publicada vira recado", async () => {
    const { admin } = adminFalso();
    const horarios = vi.fn(async () => ({
      horarios: [{ inicio: "2026-12-17T13:00:00.000Z", fim: "2026-12-17T14:00:00.000Z", quando: "qua., 17/12 às 10:00" }],
      ha_mais: true,
      publicou_horarios: true,
    }));
    const r = await agendaNaLigacao(admin, pedidoDaAgenda.parse({ orgId: ORG, acao: "horarios", atendimento: "avaliacao" }), "req", { horarios });
    expect(r).toEqual({ ok: true, horarios: [{ inicio: "2026-12-17T13:00:00.000Z", quando: "qua., 17/12 às 10:00" }], ha_mais: true });
    expect(horarios).toHaveBeenCalledWith(expect.objectContaining({ event_type_slug: "avaliacao", dias_a_frente: 7 }), expect.anything());

    const vazio = vi.fn(async () => ({ horarios: [], publicou_horarios: false }));
    const r2 = await agendaNaLigacao(admin, pedidoDaAgenda.parse({ orgId: ORG, acao: "horarios", atendimento: "avaliacao", dia: "2026-12-18" }), "req", { horarios: vazio });
    expect(String(r2.mensagem)).toMatch(/anote o pedido/);
  });

  it("marca no contato do telefone da ligação (cria se não existe) e diz quando ficou", async () => {
    const { admin, inseridos } = adminFalso();
    const marcar = vi.fn(async () => ({
      marcado: true,
      compromisso: { starts_at: "2026-12-17T13:00:00.000Z", time_zone: "America/Sao_Paulo", status: "confirmed" },
    }));
    const r = await agendaNaLigacao(
      admin,
      pedidoDaAgenda.parse({ orgId: ORG, acao: "marcar", atendimento: "avaliacao", inicio: "2026-12-17T13:00:00.000Z", nome: "Ana", telefone: "+5511999990000", observacao: "dor no dente" }),
      "req",
      { marcar },
    );
    expect(r.marcado).toBe(true);
    expect(String(r.quando)).toContain("10:00");
    expect(r.aguardando_confirmacao).toBeUndefined();
    expect(inseridos[0]).toMatchObject({ organization_id: ORG, phone_number: "+5511999990000", name: "Ana", source: "ligacao_ia" });
    expect(marcar).toHaveBeenCalledWith(
      expect.objectContaining({ contact_id: CONTATO, event_type_slug: "avaliacao", starts_at: "2026-12-17T13:00:00.000Z", notes: "Marcado pela IA durante a ligação. dor no dente" }),
      expect.objectContaining({ organizationId: ORG, role: "ai_operator" }),
    );
  });

  it("contato que já existe não é duplicado", async () => {
    const { admin, inseridos } = adminFalso({ contatoExistente: { id: CONTATO, name: "Ana Souza", display_name: "Ana Souza" } });
    const marcar = vi.fn(async () => ({ marcado: true, compromisso: { starts_at: "2026-12-17T13:00:00.000Z", status: "pending" } }));
    const r = await agendaNaLigacao(
      admin,
      pedidoDaAgenda.parse({ orgId: ORG, acao: "marcar", atendimento: "avaliacao", inicio: "2026-12-17T13:00:00.000Z", nome: "Ana", telefone: "+5511999990000" }),
      "req",
      { marcar },
    );
    expect(inseridos).toHaveLength(0);
    expect(r.aguardando_confirmacao).toBe(true);
  });

  it("horário recusado pela agenda volta como recusa, nunca como marcado", async () => {
    const { admin } = adminFalso({ contatoExistente: { id: CONTATO, name: "Ana", display_name: "Ana" } });
    const marcar = vi.fn(async () => ({ marcado: false, motivo: "agenda_conflito", mensagem: "esse horário acabou de ser ocupado" }));
    const r = await agendaNaLigacao(
      admin,
      pedidoDaAgenda.parse({ orgId: ORG, acao: "marcar", atendimento: "avaliacao", inicio: "2026-12-17T13:00:00.000Z", nome: "Ana", telefone: "+5511999990000" }),
      "req",
      { marcar },
    );
    expect(r).toMatchObject({ ok: false, marcado: false, motivo: "agenda_conflito" });
  });

  it("sem telefone não marca", async () => {
    const { admin } = adminFalso();
    const marcar = vi.fn();
    const r = await agendaNaLigacao(
      admin,
      pedidoDaAgenda.parse({ orgId: ORG, acao: "marcar", atendimento: "a", inicio: "2026-12-17T13:00:00.000Z", nome: "Ana", telefone: "" }),
      "req",
      { marcar },
    );
    expect(r.marcado).toBe(false);
    expect(marcar).not.toHaveBeenCalled();
  });
});

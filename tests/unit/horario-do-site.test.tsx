/**
 * O horário de atendimento escrito no site vira SUGESTÃO para a agenda: o dono
 * cola a URL, a IA lê, o painel oferece "Usar na agenda" e, com um clique, a IA
 * do WhatsApp e do telefone passa a marcar horário (16/12/2026).
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { IdiomaProvider } from "@/lib/i18n/IdiomaProvider";
import {
  horarioDasPaginas,
  horarioDoTexto,
  horarioDosDadosEstruturados,
  janelasDoTexto,
  lerHorarioGuardado,
  resumoDaJornada,
} from "@/lib/agenda/horario-do-site";
import { estadoDoHorarioDoSite, jornadaDoSite } from "@/lib/agenda/usar-horario-do-site";
import { lerSite } from "@/lib/ai/rag/ingest/site";
import { availabilityScheduleSchema } from "@/lib/schemas/routing";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/lib/api/client", () => ({ apiClient: api }));

import { HorarioDoSite } from "@/components/agenda/HorarioDoSite";

const curto = (w: Array<{ dow: number; start: string; end: string }>) => w.map((x) => `${x.dow} ${x.start}-${x.end}`);
const SEG_SEX = (ini: string, fim: string) => [1, 2, 3, 4, 5].map((d) => `${d} ${ini}-${fim}`);

describe("lê o horário escrito para gente", () => {
  it.each([
    ["Segunda a Sexta: 8h às 18h | Sábado: 8h às 12h", [...SEG_SEX("08:00", "18:00"), "6 08:00-12:00"]],
    ["Seg. a Sex. das 08:00 às 18:00\nSáb. das 08:00 às 12:00\nDomingo: fechado", [...SEG_SEX("08:00", "18:00"), "6 08:00-12:00"]],
    ["Atendemos das 8h às 18h, de segunda a sexta", SEG_SEX("08:00", "18:00")],
    ["Segunda, quarta e sexta 9h-17h", ["1 09:00-17:00", "3 09:00-17:00", "5 09:00-17:00"]],
    ["Dias úteis das 7h30 às 17h30", SEG_SEX("07:30", "17:30")],
    ["segunda feira a sábado 8 às 18h", [...SEG_SEX("08:00", "18:00"), "6 08:00-18:00"]],
    ["Lunes a viernes de 9:00 a 18:00", SEG_SEX("09:00", "18:00")],
    ["Mon–Fri 9am–5pm, Sat 10am-2pm", [...SEG_SEX("09:00", "17:00"), "6 10:00-14:00"]],
  ])("%s", (texto, esperado) => {
    expect(curto(janelasDoTexto(texto))).toEqual(esperado);
  });

  it("almoço vira duas janelas no mesmo dia", () => {
    const w = janelasDoTexto("de segunda a sexta-feira, das 8h às 12h e das 14h às 18h, e aos sábados das 8h às 12h");
    expect(curto(w.filter((x) => x.dow === 1))).toEqual(["1 08:00-12:00", "1 14:00-18:00"]);
    expect(curto(w.filter((x) => x.dow === 6))).toEqual(["6 08:00-12:00"]);
  });

  it("telefone, CEP e preço não viram horário", () => {
    expect(janelasDoTexto("Telefone (83) 3333-4444 · CEP 58540-000 · R$ 10 a 20")).toEqual([]);
  });

  it("hora solta numa frase e dia na frase seguinte não se misturam", () => {
    expect(curto(janelasDoTexto("Aberto das 8h às 18h. Sábado das 8h às 12h."))).toEqual(["6 08:00-12:00"]);
  });

  it("com rótulo, junta as linhas quebradas e mostra o trecho certo", () => {
    const r = horarioDoTexto("Bem-vindo\nHorário de funcionamento\nSegunda a Sexta\n08h às 18h\nRua A, 10");
    expect(r?.comRotulo).toBe(true);
    expect(curto(r!.windows)).toEqual(SEG_SEX("08:00", "18:00"));
    expect(r?.trecho).toBe("Segunda a Sexta · 08h às 18h");
  });

  it("um dia só, sem rótulo, não é horário de atendimento", () => {
    expect(horarioDoTexto("Aula de pilates na segunda às 19h\nOutro texto")).toBeNull();
  });
});

describe("lê o horário escrito para máquina (schema.org)", () => {
  it("openingHoursSpecification do JSON-LD, com dia em URL e fechamento com segundos", () => {
    const html = `<script type="application/ld+json">{"@type":"Dentist","openingHoursSpecification":[
      {"dayOfWeek":["https://schema.org/Monday","Tuesday","Wednesday","Thursday","Friday"],"opens":"08:00","closes":"18:00"},
      {"dayOfWeek":"Saturday","opens":"08:00:00","closes":"12:00:00"}]}</script>`;
    expect(curto(horarioDosDadosEstruturados(html)!.windows)).toEqual([...SEG_SEX("08:00", "18:00"), "6 08:00-12:00"]);
  });

  it("openingHours em @graph e microdata", () => {
    const ld = `<script type="application/ld+json">{"@graph":[{"openingHours":["Mo,We,Fr 09:00-17:00","Sa 08:00-12:00"]}]}</script>`;
    expect(curto(horarioDosDadosEstruturados(ld)!.windows)).toEqual(["1 09:00-17:00", "3 09:00-17:00", "5 09:00-17:00", "6 08:00-12:00"]);
    const md = `<meta itemprop="openingHours" content="Mo-Fr 09:00-17:00">`;
    expect(curto(horarioDosDadosEstruturados(md)!.windows)).toEqual(SEG_SEX("09:00", "17:00"));
  });

  it("JSON quebrado não derruba a leitura", () => {
    expect(horarioDosDadosEstruturados(`<script type="application/ld+json">{oops</script>`)).toBeNull();
  });

  it("dado estruturado ganha do texto", () => {
    const r = horarioDasPaginas([
      { url: "https://a.com/", texto: "Horário: segunda a sexta 7h às 19h" },
      { url: "https://a.com/contato", html: `<meta itemprop="openingHours" content="Mo-Fr 09:00-17:00">`, texto: "x" },
    ]);
    expect(r?.origem).toBe("dados_estruturados");
    expect(r?.pagina).toBe("https://a.com/contato");
  });
});

describe("a leitura do site devolve o horário", () => {
  it("o horário da página de contato chega junto com as páginas", async () => {
    const paginas: Record<string, string> = {
      "https://exemplo.com.br/": `<h1>Clínica Sorriso</h1><p>Clareamento e implantes com hora marcada.</p><a href="/contato">Contato</a>`,
      "https://exemplo.com.br/contato": `<h2>Horário de atendimento</h2><p>Segunda a sexta, das 8h às 18h</p><p>Sábado, das 8h às 12h</p>`,
    };
    const f = (async (url: string) =>
      paginas[url]
        ? new Response(paginas[url], { headers: { "content-type": "text/html" } })
        : new Response("", { status: 404 })) as typeof fetch;
    const r = await lerSite("exemplo.com.br", { fetch: f, resolver: async () => ["93.184.216.34"] });
    expect(r.horario?.pagina).toBe("https://exemplo.com.br/contato");
    expect(curto(r.horario!.windows)).toEqual([...SEG_SEX("08:00", "18:00"), "6 08:00-12:00"]);
  });
});

describe("o que vai para a agenda", () => {
  const SUGESTAO = { windows: [{ dow: 1, start: "08:00", end: "18:00" }], trecho: "Seg 8h às 18h", origem: "texto" };

  it("jsonb guardado é conferido de novo; lixo não vira jornada", () => {
    expect(lerHorarioGuardado(SUGESTAO)?.windows).toHaveLength(1);
    expect(lerHorarioGuardado({ windows: [{ dow: 9, start: "8", end: "x" }] })).toBeNull();
    expect(lerHorarioGuardado(null)).toBeNull();
  });

  it("fuso inválido cai no próximo, e a jornada passa no schema da agenda", () => {
    const j = jornadaDoSite(lerHorarioGuardado(SUGESTAO)!, "America/Asunción", "America/Manaus");
    expect(j?.timezone).toBe("America/Manaus");
    expect(availabilityScheduleSchema.safeParse(j).success).toBe(true);
    expect(jornadaDoSite(lerHorarioGuardado(SUGESTAO)!, null)?.timezone).toBe("America/Sao_Paulo");
  });

  it("resumo agrupa dias iguais e seguidos", () => {
    const dias = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
    const w = janelasDoTexto("Segunda a Sexta: 8h às 18h | Sábado: 8h às 12h");
    expect(resumoDaJornada(w, dias)).toBe("Seg–Sex 08:00–18:00 · Sáb 08:00–12:00");
  });
});

/** Supabase de mentira: só as três leituras de `estadoDoHorarioDoSite`. */
function adminFalso(t: { fontes: unknown[]; tipos: unknown[]; disp: unknown[] }) {
  return {
    from(tabela: string) {
      const dados = tabela === "ai_knowledge_sources" ? t.fontes : tabela === "calendar_event_types" ? t.tipos : t.disp;
      const q: Record<string, unknown> = {};
      for (const m of ["select", "eq", "in", "order", "limit"]) q[m] = () => q;
      q.then = (r: (v: unknown) => unknown) => Promise.resolve({ data: dados, error: null }).then(r);
      return q;
    },
  } as unknown as SupabaseClient;
}

describe("nunca sobrescreve horário publicado", () => {
  const fonte = { source_metadata: { horario_do_site: { windows: [{ dow: 1, start: "08:00", end: "18:00" }], trecho: "x", origem: "texto" } } };
  const tipos = [{ default_owner_user_id: "u1" }, { default_owner_user_id: "u1" }, { default_owner_user_id: "u2" }, { default_owner_user_id: "u3" }];

  it("só quem não publicou recebe; jornada corrompida fica para a Equipe", async () => {
    const r = await estadoDoHorarioDoSite(
      adminFalso({
        fontes: [fonte],
        tipos,
        disp: [
          { user_id: "u1", schedule: { timezone: "America/Manaus", windows: [] } },
          { user_id: "u2", schedule: { timezone: "America/Sao_Paulo", windows: [{ dow: 2, start: "09:00", end: "12:00" }] } },
          { user_id: "u3", schedule: { windows: null } },
        ],
      }),
      "org",
    );
    expect(r.sugestao).not.toBeNull();
    expect(r.semHorario).toEqual([{ userId: "u1", fuso: "America/Manaus" }]);
  });

  it("quem nem tem linha de disponibilidade também recebe", async () => {
    const r = await estadoDoHorarioDoSite(adminFalso({ fontes: [fonte], tipos: [{ default_owner_user_id: "u9" }], disp: [] }), "org");
    expect(r.semHorario).toEqual([{ userId: "u9", fuso: null }]);
  });

  it("sem horário no site não há sugestão", async () => {
    const r = await estadoDoHorarioDoSite(adminFalso({ fontes: [{ source_metadata: { url: "x" } }], tipos, disp: [] }), "org");
    expect(r).toEqual({ sugestao: null, semHorario: [] });
  });
});

describe("a faixa no painel", () => {
  let client: QueryClient;
  beforeEach(() => {
    vi.clearAllMocks();
    client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  });
  afterEach(() => {
    cleanup();
    client.clear();
  });
  const abrir = () =>
    render(
      <IdiomaProvider locale="pt-BR">
        <QueryClientProvider client={client}>
          <HorarioDoSite />
        </QueryClientProvider>
      </IdiomaProvider>,
    );
  const sugestao = {
    windows: janelasDoTexto("Segunda a Sexta: 8h às 18h | Sábado: 8h às 12h"),
    trecho: "Segunda a Sexta: 8h às 18h | Sábado: 8h às 12h",
    origem: "texto",
  };

  it("mostra o horário, o trecho do site e usa com um clique", async () => {
    api.get.mockResolvedValue({ data: { sugestao, sem_horario: 1, pode_aplicar: true } });
    api.post.mockResolvedValue({ data: { aplicado: 1 } });
    abrir();
    expect((await screen.findByTestId("horario-do-site-resumo")).textContent).toBe("Seg–Sex 08:00–18:00 · Sáb 08:00–12:00");
    expect(screen.getByText(/Segunda a Sexta: 8h às 18h/)).toBeTruthy();
    fireEvent.click(screen.getByTestId("usar-horario-do-site"));
    await waitFor(() => expect(screen.getByTestId("horario-do-site-usado")).toBeTruthy());
    expect(api.post).toHaveBeenCalledWith("/api/v1/agenda/horario-do-site", {});
  });

  it("some quando todos já publicaram horário", async () => {
    api.get.mockResolvedValue({ data: { sugestao, sem_horario: 0, pode_aplicar: true } });
    abrir();
    await waitFor(() => expect(api.get).toHaveBeenCalled());
    expect(screen.queryByTestId("horario-do-site")).toBeNull();
  });

  it("atendente sem permissão vê o horário, mas não o botão", async () => {
    api.get.mockResolvedValue({ data: { sugestao, sem_horario: 1, pode_aplicar: false } });
    abrir();
    await screen.findByTestId("horario-do-site");
    expect(screen.queryByTestId("usar-horario-do-site")).toBeNull();
  });
});

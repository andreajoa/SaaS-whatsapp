import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A conta Stripe pode ser compartilhada com outros produtos (apostilas, loja…)
 * e o endpoint recebe TODO checkout dela. Em 07/12/2026 um comprador de
 * apostila — pagamento único, sem assinatura, sem organização — recebeu
 * "sua assinatura está ativa" da Atenza e entrou em `site_leads`.
 *
 * O pagamento que não resolve para uma organização nossa não pode gerar
 * aviso, lead nem marca no funil.
 */

const disparar = vi.fn(async () => ({ tipo: "enviado" }));
const concluir = vi.fn(async () => {});
const marcar = vi.fn(async () => {});
let eventoAtual: Record<string, unknown> = {};

vi.mock("@/lib/billing/planos", () => ({ instalacaoCobra: () => true }));
vi.mock("@/lib/audit", () => ({ audit: vi.fn(async () => {}) }));
vi.mock("@/lib/billing/sincronizar", () => ({
  sincronizarAssinatura: vi.fn(async () => ({ plano: "pro", status: "active" })),
}));
vi.mock("@/lib/billing/stripe", () => ({
  verificarWebhook: () => ({ ok: true, evento: eventoAtual }),
  lerAssinatura: vi.fn(async (id: string) => ({
    id,
    customer: "cus_atenza",
    metadata: { organization_id: "11111111-1111-4111-8111-111111111111" },
  })),
}));
vi.mock("@/lib/marketing/disparo", () => ({ dispararTransacional: disparar }));
vi.mock("@/lib/marketing/funil", () => ({
  concluirTentativa: concluir,
  marcarAssinatura: marcar,
}));
vi.mock("@/lib/supabase/admin", () => {
  const encadeia: Record<string, unknown> = {};
  const fim = async () => ({ data: null, error: null });
  Object.assign(encadeia, {
    insert: fim,
    delete: () => ({ eq: fim }),
    update: () => ({ eq: fim }),
    select: () => ({ eq: () => ({ maybeSingle: fim }) }),
  });
  return { createAdminClient: () => ({ from: () => encadeia }) };
});

async function entregar(evento: Record<string, unknown>) {
  eventoAtual = evento;
  const { POST } = await import("./route");
  const req = new Request("https://atenza.test/api/v1/webhooks/stripe", {
    method: "POST",
    body: JSON.stringify(evento),
    headers: { "stripe-signature": "t=1,v1=x" },
  });
  const resposta = await POST(req as never);
  // Os avisos saem soltos (`void`); deixa a fila de microtarefas esvaziar.
  await new Promise((r) => setTimeout(r, 0));
  return resposta;
}

describe("webhook Stripe — pagamento que não é da Atenza", () => {
  beforeEach(() => {
    disparar.mockClear();
    concluir.mockClear();
    marcar.mockClear();
  });

  it("compra avulsa de outro produto: 200, e nenhum e-mail, lead ou funil", async () => {
    const resposta = await entregar({
      id: "evt_apostila",
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_live_apostila",
          mode: "payment",
          subscription: null,
          customer_details: { email: "compradora@example.com" },
          metadata: { site_id: "outro_projeto" },
        },
      },
    });

    expect(resposta.status).toBe(200);
    expect(disparar).not.toHaveBeenCalled();
    expect(concluir).not.toHaveBeenCalled();
    expect(marcar).not.toHaveBeenCalled();
  });

  it("assinatura da Atenza continua avisando", async () => {
    const resposta = await entregar({
      id: "evt_atenza",
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_live_atenza",
          mode: "subscription",
          subscription: "sub_atenza",
          client_reference_id: "11111111-1111-4111-8111-111111111111",
          customer_details: { email: "cliente@example.com" },
        },
      },
    });

    expect(resposta.status).toBe(200);
    expect(disparar).toHaveBeenCalledWith(
      expect.objectContaining({ transacionalId: "assinatura-ativa" }),
    );
    expect(marcar).toHaveBeenCalled();
  });
});

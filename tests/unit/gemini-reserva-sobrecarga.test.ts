import { describe, expect, it } from "vitest";

import {
  comReservaSeSobrecarregado,
  ehSobrecarga,
  modeloGoogleDeReserva,
} from "@/lib/agent-engine/edge/llm/providers";

type Modelo = Parameters<typeof comReservaSeSobrecarregado>[0];

function falso(modelId: string, comportamento: () => Promise<unknown>): Modelo {
  return {
    specificationVersion: "v3",
    provider: "google.generative-ai",
    modelId,
    supportedUrls: {},
    doGenerate: comportamento,
    doStream: comportamento,
  } as unknown as Modelo;
}

describe("reserva do Gemini sob sobrecarga", () => {
  it("reconhece 503/429 e a mensagem de alta demanda; não confunde erro de chave", () => {
    expect(ehSobrecarga({ statusCode: 503 })).toBe(true);
    expect(ehSobrecarga({ statusCode: 429 })).toBe(true);
    expect(ehSobrecarga(new Error("This model is currently experiencing high demand."))).toBe(true);
    expect(ehSobrecarga({ statusCode: 400, message: "API key not valid" })).toBe(false);
    expect(ehSobrecarga(null)).toBe(false);
  });

  it("modelo de reserva: flash-lite por padrão, nunca ele mesmo", () => {
    expect(modeloGoogleDeReserva("gemini-3.5-flash")).toBe("gemini-3.5-flash-lite");
    expect(modeloGoogleDeReserva("gemini-3.5-flash-lite")).toBeNull();
  });

  it("503 no principal → a MESMA chamada vai para a reserva", async () => {
    const principal = falso("gemini-3.5-flash", () => Promise.reject({ statusCode: 503, message: "high demand" }));
    const reserva = falso("gemini-3.5-flash-lite", () => Promise.resolve({ ok: "reserva" }));
    const m = comReservaSeSobrecarregado(principal, reserva);
    await expect(m.doGenerate({} as never)).resolves.toEqual({ ok: "reserva" });
    expect(m.modelId).toBe("gemini-3.5-flash");
  });

  it("erro que não é sobrecarga continua estourando (controle negativo)", async () => {
    const principal = falso("gemini-3.5-flash", () => Promise.reject({ statusCode: 400, message: "bad request" }));
    const reserva = falso("gemini-3.5-flash-lite", () => Promise.resolve({ ok: "reserva" }));
    const m = comReservaSeSobrecarregado(principal, reserva);
    await expect(m.doGenerate({} as never)).rejects.toMatchObject({ statusCode: 400 });
  });
});

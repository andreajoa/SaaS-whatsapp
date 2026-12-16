import { describe, expect, it } from "vitest";

import {
  celularE164,
  linkDoDiscador,
  passosParaOModo,
  situacaoDoEspecial,
  validarEspecial,
} from "@/lib/ligacoes-ia/modos";

const NUM = "+551141182109";
const AGORA = new Date("2026-12-16T12:00:00Z");

describe("quem atende — códigos do desvio", () => {
  it("toca primeiro usa o 61 com o tempo escolhido", () => {
    expect(passosParaOModo(NUM, "toca_primeiro", null, 20)).toEqual(["**61*1141182109**20#"]);
    expect(passosParaOModo(NUM, "toca_primeiro", "desligado", 15)).toEqual(["**61*1141182109**15#"]);
  });

  it("um modo exclui o outro: sair do 21 tira o 21 antes de pôr o 61", () => {
    expect(passosParaOModo(NUM, "toca_primeiro", "ia_atende_tudo", 20)).toEqual(["##21#", "**61*1141182109**20#"]);
  });

  it("IA atende tudo = 21; desligado = tira todos os desvios", () => {
    expect(passosParaOModo(NUM, "ia_atende_tudo", "toca_primeiro", 20)).toEqual(["**21*1141182109#"]);
    expect(passosParaOModo(NUM, "desligado", "ia_atende_tudo", 20)).toEqual(["##002#"]);
  });

  it("o link do discador leva o # codificado", () => {
    expect(linkDoDiscador("**61*1141182109**20#")).toBe("tel:**61*1141182109**20%23");
  });
});

describe("celular do dono", () => {
  it("aceita o jeito que o brasileiro digita", () => {
    expect(celularE164("(11) 99999-8888")).toBe("+5511999998888");
    expect(celularE164("011 99999-8888")).toBe("+5511999998888");
    expect(celularE164("+55 11 99999-8888")).toBe("+5511999998888");
    expect(celularE164("123")).toBeNull();
  });
});

describe("atendimento especial", () => {
  const e = { recado: "Luto", inicio: "2026-12-17T03:00:00Z", fim: "2026-12-20T03:00:00Z" };

  it("agendado → ativo → encerrado, sozinho pelas datas", () => {
    expect(situacaoDoEspecial(e, AGORA)).toBe("agendado");
    expect(situacaoDoEspecial(e, new Date("2026-12-18T12:00:00Z"))).toBe("ativo");
    expect(situacaoDoEspecial(e, new Date("2026-12-20T03:00:00Z"))).toBe("encerrado");
    expect(situacaoDoEspecial(null, AGORA)).toBeNull();
  });

  it("valida recado e datas em português simples", () => {
    expect(validarEspecial(e, AGORA)).toBeNull();
    expect(validarEspecial({ ...e, recado: " " }, AGORA)).toBe("Escreva como a IA deve atender nesse período.");
    expect(validarEspecial({ ...e, fim: e.inicio }, AGORA)).toBe("O término precisa ser depois do início.");
    expect(validarEspecial({ ...e, inicio: "2026-12-01T00:00:00Z", fim: "2026-12-10T00:00:00Z" }, AGORA)).toBe(
      "O término já passou. Escolha uma data futura.",
    );
    expect(validarEspecial({ ...e, fim: "2027-06-01T00:00:00Z" }, AGORA)).toBe("O atendimento especial pode durar no máximo 90 dias.");
  });
});

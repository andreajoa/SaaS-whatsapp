import { describe, expect, it } from "vitest";

import { contatoOficial } from "@/lib/marketing/contato";

describe("linha de vendas da Atenza (ligar e WhatsApp)", () => {
  it("aparece só no domínio oficial", () => {
    expect(contatoOficial("https://atenza.online")).not.toBeNull();
    expect(contatoOficial("https://www.atenza.online")).not.toBeNull();
    expect(contatoOficial("https://revenda.exemplo.com.br")).toBeNull();
    expect(contatoOficial("http://localhost:3000")).toBeNull();
  });

  it("liga e abre o WhatsApp no mesmo número, com mensagem no idioma da página", () => {
    const pt = contatoOficial("https://atenza.online", "pt-BR")!;
    expect(pt.ligar).toBe("tel:+13155970553");
    expect(pt.exibicao).toBe("+1 (315) 597-0553");
    expect(pt.whatsapp.startsWith("https://wa.me/13155970553?text=")).toBe(true);
    expect(decodeURIComponent(pt.whatsapp.split("text=")[1]!)).toContain("site do Atenza");
    const es = contatoOficial("https://atenza.online", "es")!;
    expect(decodeURIComponent(es.whatsapp.split("text=")[1]!)).toContain("sitio de Atenza");
  });
});

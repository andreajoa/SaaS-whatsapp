/**
 * O painel mostra as ligações que a IA atendeu — o que a página de vendas
 * promete ("a conversa vira texto e fica no painel"). Até 16/12/2026 a
 * transcrição era gravada na ficha e nenhuma tela a lia.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { LigacoesDaIA } from "@/components/contacts/LigacoesDaIA";
import {
  duracaoLegivel,
  ligacoesDoContato,
  linhasDaTranscricao,
  ultimasLigacoes,
} from "@/lib/ligacoes-ia/historico";

afterEach(() => cleanup());

const registro = (over: Record<string, unknown> = {}) => ({
  em: "2026-12-15T14:00:00.000Z",
  duracao_s: 185,
  nome: "Marta",
  o_que_queria: "Orçamento de instalação de ar-condicionado",
  dados: ["Rua das Flores, 10", "sábado de manhã"],
  proximo_passo: "Ligar de volta com o preço",
  urgente: true,
  transcricao: "IA: Olá, aqui é da empresa, como posso ajudar?\nCliente: Quero um orçamento\nde ar-condicionado.",
  ...over,
});

describe("ligacoesDoContato", () => {
  it("lê as ligações da ficha, da mais nova para a mais velha", () => {
    const l = ligacoesDoContato({
      ligacoes_ia: [registro({ em: "2026-12-10T10:00:00Z" }), registro({ em: "2026-12-15T10:00:00Z" })],
    });
    expect(l.map((x) => x.em)).toEqual(["2026-12-15T10:00:00Z", "2026-12-10T10:00:00Z"]);
    expect(l[0]).toMatchObject({ duracaoS: 185, oQueQueria: "Orçamento de instalação de ar-condicionado", urgente: true });
    expect(l[0]!.dados).toEqual(["Rua das Flores, 10", "sábado de manhã"]);
  });

  it("JSON torto não derruba: descarta o que não tem data e ignora o resto", () => {
    expect(ligacoesDoContato(null)).toEqual([]);
    expect(ligacoesDoContato({})).toEqual([]);
    expect(ligacoesDoContato({ ligacoes_ia: "x" })).toEqual([]);
    const l = ligacoesDoContato({ ligacoes_ia: [null, 3, { em: "ontem" }, { em: "2026-12-01T00:00:00Z", duracao_s: "9" }] });
    expect(l).toHaveLength(1);
    expect(l[0]).toMatchObject({ duracaoS: 0, oQueQueria: null, dados: [], urgente: false, transcricao: "" });
  });
});

describe("linhasDaTranscricao", () => {
  it("separa quem falou e junta linha quebrada na fala anterior", () => {
    expect(linhasDaTranscricao(registro().transcricao)).toEqual([
      { quem: "ia", texto: "Olá, aqui é da empresa, como posso ajudar?" },
      { quem: "cliente", texto: "Quero um orçamento de ar-condicionado." },
    ]);
  });
});

describe("ultimasLigacoes", () => {
  it("junta as fichas, ordena pela ligação e respeita o limite", () => {
    const lista = ultimasLigacoes(
      [
        { id: "a", name: "Ana", phone_number: "+5511999990000", ligacoes: [registro({ em: "2026-12-14T10:00:00Z" })] },
        { id: "b", name: null, display_name: null, phone_number: "+5511888880000", ligacoes: [registro({ em: "2026-12-16T09:00:00Z", nome: "Bruno" }), registro({ em: "2026-12-01T09:00:00Z" })] },
      ],
      2,
    );
    expect(lista.map((l) => [l.contatoId, l.contato])).toEqual([
      ["b", "Bruno"],
      ["a", "Ana"],
    ]);
  });
});

describe("duracaoLegivel", () => {
  it("minutos e segundos", () => {
    expect(duracaoLegivel(185)).toBe("3 min 05 s");
    expect(duracaoLegivel(45)).toBe("45 s");
  });
});

describe("<LigacoesDaIA /> na ficha do contato", () => {
  it("mostra o resumo e abre a conversa completa", () => {
    render(<LigacoesDaIA sourceMetadata={{ ligacoes_ia: [registro()] }} />);
    expect(screen.getByText("Ligações atendidas pela IA")).toBeInTheDocument();
    expect(screen.getByText("Orçamento de instalação de ar-condicionado")).toBeInTheDocument();
    expect(screen.getByText("Ligar de volta com o preço")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Ver a conversa completa"));
    expect(screen.getByText("Quero um orçamento de ar-condicionado.")).toBeInTheDocument();
  });

  it("contato que nunca ligou: o bloco não aparece", () => {
    const { container } = render(<LigacoesDaIA sourceMetadata={{}} />);
    expect(container).toBeEmptyDOMElement();
  });
});

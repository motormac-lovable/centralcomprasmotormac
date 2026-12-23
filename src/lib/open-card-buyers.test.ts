import { describe, it, expect } from "vitest";
import { novoCompradorAberto, saiDoFluxoSetorial, compradorNativo } from "./open-card-buyers";

const antes = (c: string) => ({ "10": "Ana", "20": "Bia" } as Record<string, string>)[c] ?? null;
const depois = (c: string) => ({ "10": "Carla", "20": "Bia" } as Record<string, string>)[c] ?? null;
const card = (over: Record<string, unknown> = {}) => ({
  kind: "materiais", status: "solicitacoes_abertas", buyer_name: "Ana", data: { itens: [{ codigo: "10" }] }, ...over,
});

describe("reclassificação de material em Solicitações Abertas", () => {
  it("troca o comprador nativo do card aberto pelo novo comprador do material", () => {
    expect(novoCompradorAberto(card(), antes, depois)).toBe("Carla");
    expect(novoCompradorAberto(card({ buyer_name: null }), antes, depois)).toBe("Carla");
  });
  it("não altera cards que já saíram de Solicitações Abertas", () => {
    expect(novoCompradorAberto(card({ status: "em_cotacao" }), antes, depois)).toBeNull();
  });
  it("preserva o comprador que assumiu o card manualmente", () => {
    expect(novoCompradorAberto(card({ buyer_name: "Thamyres" }), antes, depois)).toBeNull();
  });
  it("não altera compras setoriais nem outros tipos de solicitação", () => {
    expect(novoCompradorAberto(card({ data: { tipo_fluxo: "setorial", itens: [{ codigo: "10" }] } }), antes, depois)).toBeNull();
    expect(novoCompradorAberto(card({ kind: "contratos" }), antes, depois)).toBeNull();
  });
  it("usa o primeiro item com comprador, como na abertura", () => {
    expect(compradorNativo({ itens: [{ codigo: "99" }, { codigo: "20" }, { codigo: "10" }] }, depois)).toBe("Bia");
  });
});

describe("material desativado para Compra Setorial", () => {
  const setorial = card({ data: { tipo_fluxo: "setorial", itens: [{ codigo: "10" }, { codigo: "20" }] } });
  it("card setorial aberto com o material desativado volta ao time oficial", () => {
    expect(saiDoFluxoSetorial(setorial, new Set(["20"]))).toBe(true);
  });
  it("transfere também a compra setorial que já está Em Cotação", () => {
    expect(saiDoFluxoSetorial({ ...setorial, status: "em_cotacao" }, new Set(["20"]))).toBe(true);
  });
  it("preserva etapas posteriores e contratos", () => {
    for (const status of ["aguardando_aprovacao", "pedidos_gerados", "cotacoes_rejeitadas"]) {
      expect(saiDoFluxoSetorial({ ...setorial, status }, new Set(["20"]))).toBe(false);
    }
    expect(saiDoFluxoSetorial({ ...setorial, kind: "contratos" }, new Set(["20"]))).toBe(false);
  });
  it("não mexe em cards sem o material desativado ou não setoriais", () => {
    expect(saiDoFluxoSetorial(setorial, new Set(["30"]))).toBe(false);
    expect(saiDoFluxoSetorial(card(), new Set(["10"]))).toBe(false);
  });
});

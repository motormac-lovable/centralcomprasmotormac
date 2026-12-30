import { describe, expect, it } from "vitest";
import { historicoMatchesQuery, tituloHistorico } from "./history-search";

const lot = {
  id: "lot-1",
  kind: "materiais" as const,
  status: "cotacoes_rejeitadas",
  title: "#12202661 - Lote 1",
  codigo_unico: "12202661-L1",
  codigo_raiz: "#12202661",
  requester_name: "Leonardo Rodrigues",
  requester_email: "leonardo.rodrigues@example.com",
  buyer_name: "Comprador Responsável",
  unidade: "Porto Alegre",
  empresa: "DMMC",
  observations: [{ text: "Entrega urgente" }],
  suppliers: [{ fornecedor: "Fornecedor São José", cnpj: "12345678000199" }],
  attachments: [{ name: "Orçamento especial.pdf", path: "original/proposta.pdf" }],
  data: {
    lote_cotacao: { parent_id: "parent", numero: 1, codigo_pai: "12202661", total_itens: 3, indices: [0, 1] },
    itens: [{ codigo: "045", material: "PILHA AA" }, { codigo: "099", material: "BATERIA" }],
    departamento: "Recursos Humanos",
    centro_custo_codigo: "2104",
    pedido_compra: { numero: "PC9312269260" },
    aprovacao: { justificativa: "Reposição necessária" },
    files: [{ name: "Documento do solicitante.pdf" }],
  },
};

describe("busca ampla do histórico sem depender do título do lote", () => {
  it.each([
    "pilha", "045", "bateria", "099", "12202661", "#12202661 - lote 1",
    "MATERIAIS E SERVIÇOS", "cotações rejeitadas", "cotacoes rejeitadas",
    "Leonardo Rodrigues", "leonardo rodrigues", "example.com", "responsavel",
    "Porto Alegre", "DMMC", "Recursos Humanos", "2104", "PC9312269260",
    "São José", "12345678000199", "orcamento especial", "Documento do solicitante",
    "Reposicao necessaria", "Entrega urgente",
  ])("encontra ocorrência de %s nos dados carregados", (query) => {
    expect(historicoMatchesQuery(lot, query)).toBe(true);
  });
  it("ignora acentos, caixa e espaços externos", () => {
    expect(historicoMatchesQuery(lot, "  ORÇAMENTO ESPECIAL  ")).toBe(true);
  });
  it("retorna só os registros que contêm o termo, mantendo o lote sem o pai", () => {
    const parent = { ...lot, id: "parent", data: { itens: [{ codigo: "200", material: "CABO" }] } };
    expect([parent, lot].filter((card) => historicoMatchesQuery(card, "045")).map((card) => card.id)).toEqual(["lot-1"]);
    expect(historicoMatchesQuery(lot, "material inexistente")).toBe(false);
  });
  it("preserva todos os registros com busca vazia", () => {
    expect(historicoMatchesQuery(lot, "   ")).toBe(true);
  });
});

describe("título de materiais do lote", () => {
  it("mostra o primeiro material e o número de itens adicionais", () => {
    expect(tituloHistorico(lot)).toBe("Materiais: PILHA AA (+1)");
  });
  it("omite a contagem para um único item", () => {
    expect(tituloHistorico({ ...lot, data: { ...lot.data, itens: [lot.data.itens[0]] } })).toBe("Materiais: PILHA AA");
  });
  it("preserva o título salvo de lotes vazios e de solicitações normais", () => {
    expect(tituloHistorico({ ...lot, data: { ...lot.data, itens: [] } })).toBe(lot.title);
    expect(tituloHistorico({ ...lot, title: "Título original", data: { itens: lot.data.itens } })).toBe("Título original");
  });
});
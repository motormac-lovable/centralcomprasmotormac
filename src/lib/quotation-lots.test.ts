import { describe, expect, it } from "vitest";
import {
  calculateLotPrices,
  codigoSolicitacao,
  lotTitle,
  orderLotHistory,
  podeCriarLote,
} from "./quotation-lots";
import { aplicaPedidoCompra } from "./purchase-order-number";
describe("fracionamento sem alterar compras integrais", () => {
  it("emite pedidos somente nos lotes e compras normais, nunca duplicando no pai consolidado", () => {
    expect(
      aplicaPedidoCompra({
        kind: "materiais",
        status: "pedidos_gerados",
        data: { fracionamento: { total_itens: 20 } },
      }),
    ).toBe(false);
    expect(aplicaPedidoCompra({ kind: "materiais", status: "pedidos_gerados", data: {} })).toBe(
      true,
    );
    expect(aplicaPedidoCompra({ kind: "contratos", status: "pedidos_gerados", data: {} })).toBe(
      false,
    );
  });
  it("exige ao menos 1 material selecionado e ao menos 1 mantido na solicitação original", () => {
    expect(podeCriarLote(3, [0])).toBe(true);
    expect(podeCriarLote(3, [0, 1])).toBe(true);
    expect(podeCriarLote(3, [])).toBe(false);
    expect(podeCriarLote(3, [0, 1, 2])).toBe(false);
    expect(podeCriarLote(2, [0, 0, 5])).toBe(true);
    expect(podeCriarLote(1, [0])).toBe(false);
  });
  it("identifica o lote pelo código da solicitação original e mantém o código da solicitação normal", () => {
    expect(
      codigoSolicitacao({
        codigo_unico: "12202661-L1",
        data: { lote_cotacao: { parent_id: "p", codigo_pai: "12202661", numero: 1, total_itens: 2, indices: [0] } },
      }),
    ).toBe("#12202661 - Lote 1");
    expect(codigoSolicitacao({ codigo_unico: "12202661", data: {} })).toBe("#12202661");
  });
  it("calcula valores por quantidade exclusiva de cada lote", () => {
    expect(
      calculateLotPrices([{ codigo: "A", descricao: "A", quantidade: 3, unidade: "UN" }], [12.5]),
    ).toEqual([{ valor_unitario: 12.5, valor_total: 37.5 }]);
  });
  it("usa título sem nome do fornecedor", () => {
    expect(
      lotTitle({ parent_id: "p", codigo_pai: "1234", numero: 2, total_itens: 20, indices: [5] }),
    ).toBe("#1234 - Lote 2");
  });
  it("ordena pai e linhas independentes de lotes em sequência", () => {
    const parent = { id: "p", data: {}, created_at: "2026-12-08" };
    const child = (n: number) => ({
      id: `l${n}`,
      data: {
        lote_cotacao: {
          parent_id: "p",
          numero: n,
          codigo_pai: "1234",
          total_itens: 20,
          indices: [n],
        },
      },
      created_at: "2026-12-08",
    });
    expect(orderLotHistory([child(2), child(1), parent]).map((c) => c.id)).toEqual([
      "p",
      "l1",
      "l2",
    ]);
  });
});

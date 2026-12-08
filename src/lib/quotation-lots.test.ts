import { describe, expect, it } from "vitest";
import {
  calculateLotPrices,
  itemLotState,
  lotProgress,
  lotTitle,
  orderLotHistory,
  type LinkedLot,
} from "./quotation-lots";
import { aplicaPedidoCompra } from "./purchase-order-number";
const lots: LinkedLot[] = [
  {
    numero: 1,
    item_indices: [0, 1, 2, 3, 4],
    card: { status: "aguardando_aprovacao", data: {}, suppliers: [] },
  },
];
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
  it("reserva somente 5 de 20 itens e mantém os demais disponíveis", () => {
    expect(itemLotState(4, lots).available).toBe(false);
    expect(itemLotState(5, lots).available).toBe(true);
    expect(lotProgress(20, lots)).toEqual({ bought: 0, total: 20, percent: 0 });
  });
  it("marca 5 de 20 comprados após aprovação, com PC e fornecedor do lote", () => {
    const approved = [
      {
        ...lots[0],
        numero: 1,
        item_indices: [0, 1, 2, 3, 4],
        card: {
          status: "pedidos_gerados",
          data: { pedido_compra: { numero: "PC9312260001" } },
          suppliers: [{ chosen: true, fornecedor: "Fornecedor X" }],
        },
      },
    ];
    expect(lotProgress(20, approved)).toEqual({ bought: 5, total: 20, percent: 25 });
    expect(itemLotState(0, approved).label).toContain("PC #PC9312260001 (Fornecedor X)");
  });
  it("libera os itens de lote rejeitado", () => {
    expect(
      itemLotState(0, [
        {
          numero: 1,
          item_indices: [0],
          card: { status: "cotacoes_rejeitadas", data: {}, suppliers: [] },
        },
      ]).available,
    ).toBe(true);
  });
  it("conclui somente com 100% dos itens comprados", () => {
    const full = [
      {
        numero: 1,
        item_indices: [0, 1],
        card: { status: "pedidos_gerados", data: {}, suppliers: [] },
      },
    ];
    expect(lotProgress(2, full).percent).toBe(100);
    expect(lotProgress(3, full).percent).toBe(67);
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

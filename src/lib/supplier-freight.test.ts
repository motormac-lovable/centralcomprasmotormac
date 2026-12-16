import { describe, expect, it } from "vitest";
import { ajustarTotalPorFrete, centavos, fretePedido, totalComFrete, totalItensComFrete } from "./supplier-freight";

describe("frete no mapa comparativo", () => {
  it("frete compõe o total do pedido", () => {
    expect(centavos(totalComFrete("R$ 1.000,00", "R$ 150,50"))).toBe(115050);
  });
  it("frete zerado mantém o total", () => {
    expect(centavos(totalComFrete("R$ 1.000,00", "R$ 0,00"))).toBe(100000);
  });
  it("alterar o frete ajusta o total pela diferença", () => {
    expect(centavos(ajustarTotalPorFrete("R$ 1.100,00", "R$ 100,00", "R$ 250,00"))).toBe(125000);
  });
  it("salvar valores por item preserva o frete no total do pedido", () => {
    expect(totalItensComFrete(2404.4, "R$ 20,00")).toBe("2424.40");
    expect(totalItensComFrete(2404.4, undefined)).toBe("2404.40");
  });
  it("pedido discrimina o frete que já está dentro do total", () => {
    expect(fretePedido("2424.40", "R$ 20,00", [2000, 404.4])).toEqual({ frete: 2000, total: 242440 });
    expect(fretePedido("R$ 1.150,00", "R$ 150,00")).toEqual({ frete: 15000, total: 115000 });
  });
  it("pedido soma o frete quando o valor gravado é só a soma dos itens", () => {
    expect(fretePedido("R$ 2.407,90", "R$ 20,00", [2000, 407.9])).toEqual({ frete: 2000, total: 242790 });
  });
  it("pedido sem frete mantém o total", () => {
    expect(fretePedido("R$ 100,00", "R$ 0,00", [100])).toEqual({ frete: 0, total: 10000 });
  });
});

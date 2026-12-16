import { describe, expect, it } from "vitest";
import { ajustarTotalPorFrete, centavos, freteDiscriminado, totalComFrete, totalItensComFrete } from "./supplier-freight";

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
  it("pedido discrimina o frete quando itens + frete fecham o total", () => {
    expect(freteDiscriminado("2424.40", "R$ 20,00", [2000, 404.4])).toBe(2000);
    expect(freteDiscriminado("R$ 1.150,00", "R$ 150,00")).toBe(15000);
  });
  it("pedido não discrimina frete ausente ou que não fecha com o total", () => {
    expect(freteDiscriminado("2404.40", "R$ 20,00", [2000, 404.4])).toBe(0);
    expect(freteDiscriminado("R$ 100,00", "R$ 0,00")).toBe(0);
  });
});

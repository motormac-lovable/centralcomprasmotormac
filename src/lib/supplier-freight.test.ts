import { describe, expect, it } from "vitest";
import { ajustarTotalPorFrete, centavos, totalComFrete } from "./supplier-freight";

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
});

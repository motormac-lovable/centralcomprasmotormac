import { describe, expect, it } from "vitest";
import { extensaoRateioValida, temRateio } from "./rateio";
import { montarCamposPipefy } from "./pipefy-payload";

describe("rateio", () => {
  it("aceita Excel, Word, PDF e imagens e bloqueia outros formatos", () => {
    for (const n of ["a.xlsx", "a.XLS", "a.docx", "a.doc", "a.pdf", "a.jpg", "a.jpeg", "a.png"]) expect(extensaoRateioValida(n)).toBe(true);
    for (const n of ["a.zip", "a.exe", "a.csv"]) expect(extensaoRateioValida(n)).toBe(false);
  });
  it("não vale para Contratos nem sem documento", () => {
    const data = { tem_rateio: true, rateio_arquivo: { name: "r.xlsx", path: "u/r.xlsx" } };
    expect(temRateio(data, "compras")).toBe(true);
    expect(temRateio(data, "contratos")).toBe(false);
    expect(temRateio({ tem_rateio: true }, "compras")).toBe(false);
  });
  it("com rateio envia Tipo de lançamento Rateio sem exigir Centro de Custo", () => {
    const card = { id: "1", data: { tem_rateio: true, rateio_arquivo: { name: "r.xlsx", path: "u/r.xlsx" } } };
    const r = montarCamposPipefy(card as any, "c@x.com", "compras");
    expect(r.pendencias).not.toContain("Centro de Custo não informado.");
    expect(r.campos.find((c) => c.field_id === "tipo_de_lan_amento")?.field_value).toBe("Rateio");
    expect(r.campos.some((c) => c.field_id === "centro_de_custo" || c.field_id === "centro_de_custos")).toBe(false);
  });
  it("sem rateio mantém Centro de Custo obrigatório", () => {
    const r = montarCamposPipefy({ id: "1", data: {} } as any, "c@x.com", "compras");
    expect(r.pendencias).toContain("Centro de Custo não informado.");
    expect(r.campos.find((c) => c.field_id === "tipo_de_lan_amento")?.field_value).toBe("Centro de Custo");
  });
});

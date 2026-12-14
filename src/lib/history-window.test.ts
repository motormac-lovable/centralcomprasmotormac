import { describe, it, expect } from "vitest";
import { inicioHistoricoSolicitante } from "./history-window";
describe("inicioHistoricoSolicitante", () => {
  it("limita aos últimos 30 dias", () => {
    expect(inicioHistoricoSolicitante("2020-01-01T00:00:00.000Z", new Date("2026-12-31T00:00:00.000Z"))).toBe("2026-12-01T00:00:00.000Z");
  });
  it("nunca vai antes do corte de produção", () => {
    expect(inicioHistoricoSolicitante("2026-12-20T00:00:00.000Z", new Date("2026-12-31T00:00:00.000Z"))).toBe("2026-12-20T00:00:00.000Z");
  });
});

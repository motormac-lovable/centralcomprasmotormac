import { describe, expect, it } from "vitest";
import {
  REJECTION_DRAG_MESSAGE,
  REJECTION_MOTIVO_MESSAGE,
  rejectionMotivoError,
} from "./kanban-rejection";

describe("rejeição de cotação no Kanban", () => {
  it("exige justificativa digitada na interface", () => {
    expect(rejectionMotivoError()).toBe(REJECTION_MOTIVO_MESSAGE);
    expect(rejectionMotivoError("")).toBe(REJECTION_MOTIVO_MESSAGE);
    expect(rejectionMotivoError("   ")).toBe(REJECTION_MOTIVO_MESSAGE);
    expect(rejectionMotivoError("valor acima do orçado")).toBeNull();
  });

  it("orienta o arrasto direto para a coluna de rejeitadas", () => {
    expect(REJECTION_DRAG_MESSAGE).toContain("justificativa obrigatória");
  });
});

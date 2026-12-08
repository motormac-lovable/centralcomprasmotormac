import { describe, expect, it } from "vitest";
import { KANBAN_DEFAULT_DATE_FROM } from "./kanban-period";

describe("período inicial do Kanban", () => {
  it("inicia o período em 07/12/2026", () => {
    expect(KANBAN_DEFAULT_DATE_FROM).toBe("2026-12-07");
  });
});
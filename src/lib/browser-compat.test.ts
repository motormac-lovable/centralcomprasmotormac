import { describe, expect, it, vi } from "vitest";
import { createBrowserId } from "./browser-compat";

describe("Identificadores em HTTP interno", () => {
  it("gera UUID v4 sem randomUUID e sem reduzir a aleatoriedade", () => {
    const randomUUID = vi.spyOn(crypto, "randomUUID").mockImplementation(() => { throw new Error("Indisponível em HTTP"); });
    try {
      const ids = Array.from({ length: 100 }, () => createBrowserId());
      expect(new Set(ids).size).toBe(100);
      for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      expect(randomUUID).not.toHaveBeenCalled();
    } finally { randomUUID.mockRestore(); }
  });
});
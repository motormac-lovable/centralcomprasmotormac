import { beforeEach, describe, it, expect, vi } from "vitest";
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({
    middleware() {
      return this;
    },
    inputValidator() {
      return this;
    },
    handler(fn: unknown) {
      return fn;
    },
  }),
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
import { criarLoteCotacao } from "./quotation-lots.functions";
const rpc = vi.fn();
const context = { supabase: { rpc } };
beforeEach(() => {
  vi.clearAllMocks();
});
describe("lotes com aprovação oficial e pedido independente", () => {
  it("envia exatamente os índices selecionados, sem itens extras", async () => {
    rpc.mockResolvedValue({ data: { id: "child" }, error: null });
    await (criarLoteCotacao as unknown as (v: unknown) => Promise<unknown>)({
      data: { parentId: "parent", indices: [0, 4] },
      context,
    });
    expect(rpc).toHaveBeenCalledWith("create_quotation_lot", {
      _parent_id: "parent",
      _indices: [0, 4],
    });
  });
  it("repassa em português a recusa de transferir todos os materiais", async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { message: "Mantenha ao menos 1 material na solicitação original" },
    });
    await expect(
      (criarLoteCotacao as unknown as (v: unknown) => Promise<unknown>)({
        data: { parentId: "parent", indices: [0, 1] },
        context,
      }),
    ).rejects.toThrow("Mantenha ao menos 1 material");
  });
});

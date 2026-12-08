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
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {} }));
vi.mock("@/lib/purchase-order.server", () => ({ emitirPedidoCompra: vi.fn() }));
import {
  aprovarLoteCotacao,
  criarLoteCotacao,
  enviarLoteAprovacao,
} from "./quotation-lots.functions";
import { emitirPedidoCompra } from "./purchase-order.server";
const rpc = vi.fn();
const context = { supabase: { rpc } };
const approve = aprovarLoteCotacao as unknown as (
  args: unknown,
) => Promise<{ pedido: { numero: string } | null }>;
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(emitirPedidoCompra).mockResolvedValue({
    numero: "PC9312260001",
    email_status: "sem_email",
  });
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
  it("usa o envio validado exclusivo do lote", async () => {
    rpc.mockResolvedValue({ data: { id: "child" }, error: null });
    await (enviarLoteAprovacao as unknown as (v: unknown) => Promise<unknown>)({
      data: { childId: "child" },
      context,
    });
    expect(rpc).toHaveBeenCalledWith("submit_quotation_lot", { _child_id: "child" });
  });
  it("aprova o filho pelo invólucro da decisão oficial e emite somente seu PC", async () => {
    rpc.mockResolvedValue({ data: { id: "child", status: "pedidos_gerados" }, error: null });
    const result = await approve({
      data: { childId: "child", supplierId: "supplier", justificativa: "Fornecedor único" },
      context,
    });
    expect(rpc).toHaveBeenCalledWith("decide_quotation_lot", {
      _child_id: "child",
      _action: "aprovar",
      _supplier_id: "supplier",
      _justificativa: "Fornecedor único",
    });
    expect(emitirPedidoCompra).toHaveBeenCalledWith({}, "child");
    expect(result.pedido?.numero).toBe("PC9312260001");
  });
  it("não emite PC quando a alçada vigente de R$ 5.000 recusa a aprovação", async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { message: "Administrador só pode aprovar até R$ 5.000,00" },
    });
    await expect(
      approve({
        data: { childId: "child", supplierId: "supplier", justificativa: "Teste" },
        context,
      }),
    ).rejects.toThrow("5.000,00");
    expect(emitirPedidoCompra).not.toHaveBeenCalled();
  });
});

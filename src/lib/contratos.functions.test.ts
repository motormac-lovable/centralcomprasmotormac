import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => ({ middleware() { return this; }, inputValidator() { return this; }, handler(fn: unknown) { return fn; } }) }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {} }));
vi.mock("./contratos-email.server", () => ({ notificarContrato: vi.fn().mockResolvedValue(null) }));
import { executarAcaoContrato } from "./contratos.functions";
import { notificarContrato } from "./contratos-email.server";
const run = executarAcaoContrato as unknown as (input: unknown) => Promise<{card: {status: string}; aviso: string | null}>;
const rpc = vi.fn();
beforeEach(() => vi.clearAllMocks());
describe("ações exclusivas de Contratos", () => {
  it("aprova diretamente e notifica sem emitir PC", async () => {
    rpc.mockResolvedValue({ data: { id: "card",kind: "contratos",status: "pedidos_gerados" }, error: null });
    const r = await run({ data: { cardId: "card", action: "aprovar", motivo: "" }, context: {supabase: {rpc}} });
    expect(r.card.status).toBe("pedidos_gerados");
    expect(rpc).toHaveBeenCalledWith("contract_director_action", { _card_id: "card",_action: "aprovar",_motivo: "" });
    expect(notificarContrato).toHaveBeenCalledOnce();
  });
  it("não notifica nem prossegue quando a Diretoria não autoriza", async () => {
    rpc.mockResolvedValue({ data: null,error: {message: "Decisão exclusiva da Diretoria"} });
    await expect(run({data: {cardId: "card",action: "aprovar",motivo: ""},context: {supabase: {rpc}}})).rejects.toThrow("Diretoria");
    expect(notificarContrato).not.toHaveBeenCalled();
  });
  it("lançamento Apollo não envia notificações nem altera o status", async () => {
    rpc.mockResolvedValue({data: {status: "pedidos_gerados"},error: null});
    const r = await run({data: {cardId: "card",action: "apollo",motivo: ""},context: {supabase: {rpc}}});
    expect(r.card.status).toBe("pedidos_gerados");
    expect(notificarContrato).not.toHaveBeenCalled();
  });
});
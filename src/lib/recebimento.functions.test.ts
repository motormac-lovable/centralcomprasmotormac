import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  role: "buyer", requester: "outro", assigned: "outro", status: "pedidos_gerados",
  email: "teste@example.com", setorial: false,
  docs: true, confirmed: false, update: vi.fn(), protocolo: vi.fn(),
}));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => ({
  middleware() { return this; }, inputValidator() { return this; }, handler(fn: unknown) { return fn; },
}) }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  auth: { admin: { getUserById: async () => ({ data: { user: { email: mocks.email } } }) } },
  from(table: string) {
    const chain = {
      select() { return chain; }, eq() { return chain; },
      update(value: unknown) { mocks.update(value); return chain; },
      insert: vi.fn(async () => ({ error: null })),
      async maybeSingle() {
        if (table === "kanban_cards") return { data: {
          id: "card", status: mocks.status, requester_id: mocks.requester,
          requester_email: "outro@example.com", assigned_to: mocks.assigned, buyer_name: "Outro",
          data: {
            ...(mocks.setorial ? { tipo_fluxo: "setorial" } : {}),
            faturamento: mocks.docs ? { notas_fiscais: [{}], boletos: [{}] } : {},
            dados_pagamento: { condicao_de_pagamento: "Boleto" },
            ...(mocks.confirmed ? { recebimento: { status: "confirmado" } } : {}),
          },
        } };
        return { data: table === "profiles" ? { full_name: "Comprador de teste", phone: "" } : { departments: [] } };
      },
      then(resolve: (v: unknown) => unknown) { return Promise.resolve({ error: null }).then(resolve); },
    };
    return chain;
  },
} }));
vi.mock("@/lib/pipefy-protocolo.server", () => ({ executarProtocoloPipefy: mocks.protocolo }));

import { registrarRecebimento } from "./recebimento.functions";
const run = registrarRecebimento as unknown as (args: unknown) => Promise<{ ok: boolean }>;
const input = () => ({ data: { card_id: "card", decisao: "confirmado", estrelas: 5 }, context: {
  userId: "eu", supabase: { from: () => ({ select: () => ({ eq: async () => ({ data: [{ role: mocks.role }] }) }) }) },
} });
beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(mocks, { role: "buyer", requester: "outro", assigned: "outro", status: "pedidos_gerados", email: "teste@example.com", setorial: false, docs: true, confirmed: false });
  mocks.protocolo.mockResolvedValue({ ok: true, protocolo: { card_id: "123" } });
});

describe("recebimento autorizado no servidor", () => {
  it("comprador oficial registra sem XML e chama o protocolo existente", async () => {
    expect((await run(input())).ok).toBe(true);
    expect(mocks.update).toHaveBeenCalledWith({ data: expect.objectContaining({ recebimento: expect.objectContaining({ status: "confirmado" }) }) });
    expect(mocks.protocolo).toHaveBeenCalledWith(expect.anything(), "card", "eu");
  });
  it("comprador setorial recebe sua solicitação", async () => {
    mocks.role = "comprador_setorial"; mocks.requester = "eu";
    expect((await run(input())).ok).toBe(true);
    expect(mocks.protocolo).toHaveBeenCalledTimes(1);
  });
  it("comprador setorial recebe compra atribuída a ele", async () => {
    mocks.role = "comprador_setorial"; mocks.assigned = "eu";
    expect((await run(input())).ok).toBe(true);
  });
  it("conta de suporte recebe compra setorial de outro usuário", async () => {
    mocks.role = "comprador_setorial";
    mocks.email = "compradorsetorial@motormac.com.br";
    mocks.setorial = true;
    expect((await run(input())).ok).toBe(true);
    expect(mocks.protocolo).toHaveBeenCalledTimes(1);
  });
  it("conta de suporte não recebe compra do time oficial", async () => {
    mocks.role = "comprador_setorial";
    mocks.email = "compradorsetorial@motormac.com.br";
    await expect(run(input())).rejects.toMatchObject({ status: 403 });
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("outro comprador setorial não recebe compras alheias nem dispara protocolo", async () => {
    mocks.role = "comprador_setorial";
    mocks.setorial = true;
    await expect(run(input())).rejects.toMatchObject({ status: 403 });
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.protocolo).not.toHaveBeenCalled();
  });
  it.each(["em_cotacao", "aguardando_aprovacao"])("preserva bloqueio na etapa %s", async (status) => {
    mocks.status = status;
    await expect(run(input())).rejects.toMatchObject({ status: 409 });
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("preserva exigência documental", async () => {
    mocks.docs = false;
    await expect(run(input())).rejects.toMatchObject({ status: 409 });
    expect(mocks.protocolo).not.toHaveBeenCalled();
  });
  it("não repete recebimento confirmado", async () => {
    mocks.confirmed = true;
    await expect(run(input())).rejects.toMatchObject({ status: 409 });
    expect(mocks.update).not.toHaveBeenCalled();
  });
});
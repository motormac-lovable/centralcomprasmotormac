import { afterEach, describe, expect, it, vi } from "vitest";
import { notificarContrato } from "./contratos-email.server";

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { mode: "gmail" } }) }) }) }) },
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function subjectFor(card: Record<string, unknown>, action: string): Promise<string> {
  vi.stubEnv("LOVABLE_API_KEY", "teste");
  vi.stubEnv("GOOGLE_MAIL_API_KEY_1", "teste");
  const fetchMock = vi.fn().mockResolvedValue({ ok: true });
  vi.stubGlobal("fetch", fetchMock);
  const warning = await notificarContrato({} as never, {
    codigo_unico: "TESTE",
    requester_email: "solicitante@example.com",
    data: {},
    ...card,
  } as never, action);
  expect(warning).toBeNull();
  const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
  const raw = JSON.parse(String(init.body)).raw as string;
  const message = Buffer.from(raw, "base64url").toString("utf8");
  const encodedSubject = /Subject: =\?UTF-8\?B\?([^?]+)\?=/.exec(message)?.[1];
  expect(encodedSubject).toBeTruthy();
  return Buffer.from(encodedSubject!, "base64").toString("utf8");
}

describe("autoridade nas notificações de Contratos", () => {
  it("informa aprovação pelo Desenvolvedor", async () => {
    expect(await subjectFor({ data: { contrato_decisao_autoridade: "Desenvolvedor" } }, "aprovar")).toBe("Contrato #TESTE aprovado pelo Desenvolvedor");
  });
  it("mantém a Diretoria nas demais decisões", async () => {
    expect(await subjectFor({ data: { contrato_decisao_autoridade: "Diretoria" } }, "rejeitar")).toBe("Contrato #TESTE rejeitado pela Diretoria");
  });
});

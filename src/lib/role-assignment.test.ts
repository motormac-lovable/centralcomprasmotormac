import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({
    middleware() { return this; },
    inputValidator() { return this; },
    handler(fn: unknown) { return fn; },
  }),
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {} }));

import { approveSchema } from "./buyer-applications.functions";
import { updateUserRoleSchema } from "./admin-users.functions";

const APP_ID = "3f0a2b1c-4d5e-6f70-8192-a3b4c5d6e7f8";
const USER_ID = "8f7e6d5c-4b3a-2918-7061-524334251607";

describe("aprovação de cadastro", () => {
  it("aceita o papel Comprador Setorial", () => {
    const parsed = approveSchema.parse({ application_id: APP_ID, role: "comprador_setorial" });
    expect(parsed.role).toBe("comprador_setorial");
  });
  it("continua rejeitando Proprietário e papéis inexistentes", () => {
    expect(() => approveSchema.parse({ application_id: APP_ID, role: "owner" })).toThrow();
    expect(() => approveSchema.parse({ application_id: APP_ID, role: "gerente" })).toThrow();
  });
});

describe("edição de papel de usuário registrado", () => {
  it("aceita o papel Comprador Setorial", () => {
    const parsed = updateUserRoleSchema.parse({ user_id: USER_ID, role: "comprador_setorial" });
    expect(parsed.role).toBe("comprador_setorial");
  });
  it("rejeita papel inexistente", () => {
    expect(() => updateUserRoleSchema.parse({ user_id: USER_ID, role: "gerente" })).toThrow();
  });
});

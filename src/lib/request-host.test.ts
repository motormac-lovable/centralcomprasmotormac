import { describe, expect, it } from "vitest";
import { formulariosInativosNoHost } from "./request-host";

describe("Formulários de solicitação por endereço", () => {
  it("inativa no link da Lovable", () => {
    expect(formulariosInativosNoHost("centralcomprasmotormac.lovable.app")).toBe(true);
  });
  it("mantém ativos no link interno", () => {
    expect(formulariosInativosNoHost("compras.motormac.local")).toBe(false);
  });
});

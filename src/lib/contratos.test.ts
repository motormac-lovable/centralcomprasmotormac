import { describe, expect, it } from "vitest";
import { contratoAguardandoApollo, contratoDiretoria, podeDecidirContrato, regrasContrato, TIPOS_CONTRATO } from "./contratos";
describe("Contratos exclusivos", () => {
  it("oferece os quatro tipos autorizados", () => expect(TIPOS_CONTRATO).toEqual(["Contrato novo", "Contrato novo sem documento físico", "Aditivo de contrato", "Retificação de saldo de contrato"]));
  it("exige número anterior no aditivo", () => expect(regrasContrato("Aditivo de contrato").anteriorObrigatorio).toBe(true));
  it("exige número anterior na retificação", () => expect(regrasContrato("Retificação de saldo de contrato").anteriorObrigatorio).toBe(true));
  it("dispensa número anterior no novo sem documento", () => expect(regrasContrato("Contrato novo sem documento físico").anteriorObrigatorio).toBe(false));
  it("exige anexo no novo", () => expect(regrasContrato("Contrato novo").anexoObrigatorio).toBe(true));
  it("exige anexo no aditivo", () => expect(regrasContrato("Aditivo de contrato").anexoObrigatorio).toBe(true));
  it("dispensa anexo no novo sem documento", () => expect(regrasContrato("Contrato novo sem documento físico").anexoObrigatorio).toBe(false));
  it("dispensa anexo na retificação", () => expect(regrasContrato("Retificação de saldo de contrato").anexoObrigatorio).toBe(false));
  it("dispensa financeiro na retificação", () => expect(regrasContrato("Retificação de saldo de contrato").financeiroDispensado).toBe(true));
  it("destaca contrato concluído até lançar Apollo", () => {
    expect(contratoAguardandoApollo({ kind: "contratos", status: "pedidos_gerados", data: {} })).toBe(true);
    expect(contratoAguardandoApollo({ kind: "contratos", status: "pedidos_gerados", data: { contrato_lancado_apollo: true } })).toBe(false);
  });
  it("autoriza o Desenvolvedor a aprovar e rejeitar retificação e novo sem documento", () => {
    for (const tipo of ["Retificação de saldo de contrato", "Retificação", "Contrato novo sem documento físico"]) {
      expect(podeDecidirContrato({ kind: "contratos", data: { tipo, aprovacao_diretoria: true } }, { isDirector: false, isOwner: true })).toBe(true);
    }
  });
  it("mantém contrato novo e aditivo exclusivos da Diretoria para o Desenvolvedor", () => {
    for (const tipo of ["Contrato novo", "Aditivo de contrato"]) {
      expect(podeDecidirContrato({ kind: "contratos", data: { tipo, aprovacao_diretoria: true } }, { isDirector: false, isOwner: true })).toBe(false);
      expect(podeDecidirContrato({ kind: "contratos", data: { tipo, aprovacao_diretoria: true } }, { isDirector: true, isOwner: false })).toBe(true);
    }
  });
  it("não concede a decisão do Desenvolvedor a Administradores ou Aprovadores", () => {
    const card = { kind: "contratos", data: { tipo: "Retificação de saldo de contrato", aprovacao_diretoria: true } };
    expect(podeDecidirContrato(card, { isDirector: false, isOwner: false })).toBe(false);
  });
  it("não interfere nas demais categorias", () => {
    for (const kind of ["compras", "materiais", "frete"]) {
      expect(contratoDiretoria({ kind, data: { aprovacao_diretoria: true } })).toBe(false);
      expect(contratoAguardandoApollo({ kind, status: "pedidos_gerados", data: {} })).toBe(false);
    }
  });
});
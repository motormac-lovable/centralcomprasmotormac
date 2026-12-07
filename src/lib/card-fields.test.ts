import { describe, expect, it } from "vitest";
import { camposContratoVisiveis } from "./card-fields";

const dadosPreenchidos = {
  tipo: "Retificação de saldo de contrato",
  objeto: "Reequilíbrio do contrato de locação",
  contratoAnterior: "CT-2025-104",
  razaoSocial: "Fornecedor Motormac Ltda.",
  cnpjFornecedor: "12.345.678/0001-90",
  dataInicio: "2026-02-01",
  dataFim: "2026-12-31",
  valorMensal: "R$ 4.500,00",
  valorTotal: "R$ 49.500,00",
  nomeGestor: "Gestora da Área",
  validacaoGestor: "Sim",
  validacaoJuridica: "Sim",
  justificativa: "Revisão do saldo restante",
  declaracao: true,
  aprovacao_diretoria: true,
  fluxo_contrato_diretoria: true,
  files: [{ name: "contrato.pdf", path: "contrato.pdf" }],
};

describe("apresentação completa dos contratos", () => {
  it("mantém todos os dados da retificação visíveis para o card e a Diretoria", () => {
    const fields = Object.fromEntries(camposContratoVisiveis(dadosPreenchidos));
    expect(fields).toMatchObject({
      tipo: "Retificação de saldo de contrato",
      objeto: "Reequilíbrio do contrato de locação",
      contratoAnterior: "CT-2025-104",
      razaoSocial: "Fornecedor Motormac Ltda.",
      cnpjFornecedor: "12.345.678/0001-90",
      dataInicio: "2026-02-01",
      dataFim: "2026-12-31",
      valorMensal: "R$ 4.500,00",
      valorTotal: "R$ 49.500,00",
      nomeGestor: "Gestora da Área",
      validacaoGestor: "Sim",
      validacaoJuridica: "Sim",
      justificativa: "Revisão do saldo restante",
    });
  });

  it("não apresenta declaração, controles internos ou arquivos como campos de texto", () => {
    const keys = camposContratoVisiveis(dadosPreenchidos).map(([key]) => key);
    expect(keys).not.toContain("declaracao");
    expect(keys).not.toContain("aprovacao_diretoria");
    expect(keys).not.toContain("fluxo_contrato_diretoria");
    expect(keys).not.toContain("files");
  });

  it("preserva os dados do contrato novo sem documento físico", () => {
    const fields = Object.fromEntries(camposContratoVisiveis({ ...dadosPreenchidos, tipo: "Contrato novo sem documento físico", contratoAnterior: "" }));
    expect(fields.tipo).toBe("Contrato novo sem documento físico");
    expect(fields.objeto).toBe("Reequilíbrio do contrato de locação");
    expect(fields.valorTotal).toBe("R$ 49.500,00");
  });
});

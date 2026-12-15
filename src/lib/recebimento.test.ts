import { describe, it, expect } from "vitest";
import { recebimentoStatus, notaFinal } from "./recebimento";

const docs = { faturamento: { notas_fiscais: [{}], boletos: [{}] } };

describe("recebimento", () => {
  it("fora de Pedidos Gerados fica neutro", () => {
    expect(recebimentoStatus({ status: "em_cotacao", data: docs })).toBe("neutro");
  });
  it("sem nota fiscal aguarda documentos mesmo com pagamento salvo", () => {
    expect(recebimentoStatus({ status: "pedidos_gerados", data: { faturamento: { boletos: [{}] }, dados_pagamento: { condicao_de_pagamento: "Boleto" } } })).toBe("aguardando_docs");
  });
  it("NF e boleto sem dados de pagamento ainda não liberam o aceite", () => {
    expect(recebimentoStatus({ status: "pedidos_gerados", data: docs })).toBe("aguardando_docs");
  });
  it("NF e boleto com pagamento salvo liberam o aceite sem XML", () => {
    expect(recebimentoStatus({ status: "pedidos_gerados", data: { ...docs, dados_pagamento: { condicao_de_pagamento: "Boleto" } } })).toBe("pendente_aceite");
  });
  it("depósito libera com NF e pagamento salvo, sem boleto nem XML", () => {
    expect(recebimentoStatus({ status: "pedidos_gerados", data: { faturamento: { notas_fiscais: [{}] }, dados_pagamento: { condicao_de_pagamento: "Depósito" } } })).toBe("pendente_aceite");
  });
  it("Boleto continua exigindo o anexo do boleto", () => {
    expect(recebimentoStatus({ status: "pedidos_gerados", data: { faturamento: { notas_fiscais: [{}] }, dados_pagamento: { condicao_de_pagamento: "Boleto" } } })).toBe("aguardando_docs");
  });
  it("decisão registrada fica congelada", () => {
    expect(recebimentoStatus({ status: "pedidos_gerados", data: { ...docs, recebimento: { status: "problema" } } })).toBe("problema");
  });
  it("sem estrelas escolhidas grava 5", () => {
    expect(notaFinal(0)).toBe(5);
    expect(notaFinal(3)).toBe(3);
  });
});

import { podeRegistrarRecebimento as pode } from "./recebimento";
describe("permissão de recebimento", () => {
  const base = { isRequester: false, isOwner: false, isAdmin: false, isApprover: false, approverDepartments: [] as string[], centroCustoDescricao: "SUPPLY CHAIN" };
  it("solicitante, desenvolvedor e administrador podem", () => {
    expect(pode({ ...base, isRequester: true })).toBe(true);
    expect(pode({ ...base, isOwner: true })).toBe(true);
    expect(pode({ ...base, isAdmin: true })).toBe(true);
  });
  it("aprovador só do centro de custo", () => {
    expect(pode({ ...base, isApprover: true, approverDepartments: ["SUPPLY CHAIN"] })).toBe(true);
    expect(pode({ ...base, isApprover: true, approverDepartments: ["MARKETING"] })).toBe(false);
    expect(pode(base)).toBe(false);
  });
});


describe("recebimento por compradores", () => {
  const base = { isRequester: false, isOwner: false, isAdmin: false, isApprover: false, approverDepartments: [] };
  it("comprador oficial recebe qualquer compra mesmo sem vínculo", () => {
    expect(pode({ ...base, isOfficialBuyer: true, isResponsibleBuyer: false })).toBe(true);
  });
  it("comprador setorial recebe sua própria solicitação", () => {
    expect(pode({ ...base, isSectoralBuyer: true, isRequester: true })).toBe(true);
  });
  it("comprador setorial recebe compra sob sua responsabilidade", () => {
    expect(pode({ ...base, isSectoralBuyer: true, isResponsibleBuyer: true })).toBe(true);
  });
  it("comprador setorial não recebe compras alheias", () => {
    expect(pode({ ...base, isSectoralBuyer: true, isResponsibleBuyer: false })).toBe(false);
  });
  it("conta de suporte recebe compra setorial de outro usuário", () => {
    expect(pode({ ...base, isSectoralBuyer: true, isSectoralSupport: true, isSectoralCard: true })).toBe(true);
  });
  it("conta de suporte não recebe compra do time oficial", () => {
    expect(pode({ ...base, isSectoralBuyer: true, isSectoralSupport: true, isSectoralCard: false })).toBe(false);
  });
  it("marcação de suporte sem perfil setorial não cria autoridade", () => {
    expect(pode({ ...base, isSectoralSupport: true, isSectoralCard: true })).toBe(false);
  });
  it("vínculo sem perfil comprador não cria uma nova autoridade", () => {
    expect(pode({ ...base, isResponsibleBuyer: true })).toBe(false);
  });
});

import { compradorResponsavel } from "./recebimento";
describe("vínculo de recebimento", () => {
  it("identifica pelo usuário atribuído", () => {
    expect(compradorResponsavel({ userId: "a", assignedTo: "a", fullName: null, buyerName: null })).toBe(true);
  });
  it("identifica pelo nome cadastral verificado", () => {
    expect(compradorResponsavel({ userId: "a", assignedTo: null, fullName: "Danieli Jacoby", buyerName: " DANIELI JACOBY " })).toBe(true);
  });
  it("não trata nomes vazios ou outro comprador como vínculo", () => {
    expect(compradorResponsavel({ userId: "a", assignedTo: "b", fullName: "", buyerName: "" })).toBe(false);
    expect(compradorResponsavel({ userId: "a", assignedTo: "b", fullName: "Danieli", buyerName: "Outro" })).toBe(false);
  });
});

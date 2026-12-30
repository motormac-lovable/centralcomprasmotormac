import { describe, it, expect } from "vitest";
import { centroCustoPipefy, empresaPipefy, setorPipefy } from "./pipefy-depara";
import { validarDadosPagamento, parseCondicaoMapa, normalizarVencimento, getDadosPagamento, FORMAS_PAGAMENTO, CONDICOES_PAGAMENTO } from "./pagamento";
import { montarCamposPipefy, PIPEFY_VENCIMENTO_FIELDS } from "./pipefy-payload";

describe("De/Para Pipefy", () => {
  it("setor por departamento", () => {
    expect(setorPipefy("201")).toBe("Tecnologia da Informação");
    expect(setorPipefy(250)).toBe("Compras");
    expect(setorPipefy("82")).toBe("Geradores");
    expect(setorPipefy("999")).toBeNull();
  });
  it("oficinas e serviços regionais caem no setor Oficina; 2104 em Oficina Cummins", () => {
    for (const dep of [76, 77, 78, 79, 80, 81, 116, 8]) expect(setorPipefy(dep)).toBe("Oficina");
    expect(setorPipefy(182)).toBe("JCB");
    expect(setorPipefy(155)).toBeNull();
    expect(centroCustoPipefy("2104", "OFICINA").centro_de_custo).toBe("Oficina Cummins");
  });
  it("empresa por empresa+unidade", () => {
    expect(empresaPipefy("DMMC", "Porto Alegre")?.opcao).toBe("2.1 MATRIZ");
    expect(empresaPipefy("SV Parts", "Chapecó")?.opcao).toBe("19.6 - SV PARTS CHAP/SC");
    expect(empresaPipefy("SV Parts", "Passo Fundo")).toMatchObject({ opcao: "19.4 - SV PARTS PF/RS", cnpj: "51.292.751/0006-74" });
    expect(empresaPipefy("SV Parts", "Maringá")).toMatchObject({ opcao: "19.5 - SV PARTS MG/PR", cnpj: "51.292.751/0005-93" });
    expect(empresaPipefy("NEST", "Maringá")).toBeNull();
    expect(empresaPipefy("MALB", "Colombo")?.opcao).toBe("MALB");
    expect(empresaPipefy("MALB", "Colombo")?.cnpj).toBe("13.856.334/0003-75");
  });
  it("centro de custo mapeado ou Outro", () => {
    expect(centroCustoPipefy("2122", "TI").centro_de_custo).toBe("2122 - Tecnologia da Informação");
    expect(centroCustoPipefy("2143", "X").centro_de_custo).toBe("Oficina JCB");
    expect(centroCustoPipefy("700", "NEST", "35.217.337/0001-30").centro_de_custo).toBe("201 NEST POA");
    expect(centroCustoPipefy("2150", "SUPPLY CHAIN")).toEqual({ centro_de_custo: "Outro, qual?", outro_centro_de_custo: "2150 - SUPPLY CHAIN" });
  });
  it("boleto exige boleto anexado; depósito exige dados bancários", () => {
    const base = { numero_nf: "1", valor_documento: "100", data_vencimento: "2026-11-30" };
    expect(validarDadosPagamento({ ...base, condicao_de_pagamento: "Boleto" }, false)).toContain("Anexe o boleto em Documentos de Faturamento.");
    expect(validarDadosPagamento({ ...base, condicao_de_pagamento: "Boleto" }, true)).toEqual([]);
    expect(validarDadosPagamento({ ...base, condicao_de_pagamento: "Depósito" }, false).length).toBe(1);
  });
  it("exige vencimento válido para boleto", () => {
    expect(validarDadosPagamento({ numero_nf: "1", valor_documento: "100", condicao_de_pagamento: "Boleto" }, true)).toContain("Leia o boleto para obter a data de vencimento.");
    expect(normalizarVencimento("30/11/2026")).toBe("2026-11-30");
    expect(normalizarVencimento("31/11/2026")).toBe("");
  });
  it("permite vencimento informado para pagamentos sem boleto", () => {
    const dados = { numero_nf: "1", valor_documento: "100", condicao_de_pagamento: "Adiantamento Viagem" as const };
    expect(validarDadosPagamento(dados, false)).toContain("Informe uma data de vencimento válida.");
    expect(validarDadosPagamento({ ...dados, data_vencimento: "2026-12-01" }, false)).toEqual([]);
  });
  it("exige vencimento em cada parcela", () => {
    const dados = { numero_nf: "1", valor_documento: "200", condicao_de_pagamento: "Parcelado" as const,
      parcelas_detalhe: [{ numero: 1, valor: "100", vencimento: "2026-11-30" }, { numero: 2, valor: "100" }] };
    expect(validarDadosPagamento(dados, true)).toContain("Leia os boletos para obter o vencimento de todas as parcelas.");
  });
  it("envia etiqueta Setor e vencimentos reais ao formulário público", () => {
    const { campos, pendencias } = montarCamposPipefy({ id: "1", empresa: "DMMC", unidade: "Porto Alegre", order_number: "123", title: "Compra",
      data: { pedido_compra: { numero: "PC9311260001" }, departamento: "201", centro_custo_codigo: "2122", centro_custo_descricao: "TI",
        dados_pagamento: { condicao_de_pagamento: "Parcelado", fornecedor: "Fornecedor", numero_nf: "42", valor_documento: "200",
          parcelas_detalhe: [{ numero: 1, valor: "100", vencimento: "2026-11-30" }, { numero: 2, valor: "100", vencimento: "2026-12-30" }] } } }, "comprador@motormac.com.br");
    expect(pendencias).toEqual([]);
    expect(campos).toContainEqual({ field_id: "n_mero_da_ordem_de_compra", field_value: "PC9311260001" });
    expect(campos).not.toContainEqual({ field_id: "n_mero_da_ordem_de_compra", field_value: "123" });
    expect(campos).toContainEqual({ field_id: "sele_o_de_etiqueta", field_value: ["309399978"] });
    expect(campos).toContainEqual({ field_id: "n_mero_de_parcelas", field_value: "2" });
    expect(campos).toContainEqual({ field_id: PIPEFY_VENCIMENTO_FIELDS[0], field_value: "2026-11-30T12:00:00-03:00" });
    expect(campos).toContainEqual({ field_id: PIPEFY_VENCIMENTO_FIELDS[1], field_value: "2026-12-30T12:00:00-03:00" });
  });
  it("parser do mapa comparativo", () => {
    expect(parseCondicaoMapa("30/60/90", 300).parcelas.map((p) => p.valor)).toEqual(["100.00", "100.00", "100.00"]);
    expect(parseCondicaoMapa("4x", 400).parcelas.length).toBe(4);
    expect(parseCondicaoMapa("à vista", 100).parcelado).toBe(false);
  });
});

describe("Depósito com código Pix e parcelamento opcional", () => {
  const base = { numero_nf: "1", valor_documento: "100", data_vencimento: "2026-12-01" };
  it("não permite Pix como condição de novos pagamentos", () => {
    expect(CONDICOES_PAGAMENTO).not.toContain("Pagamento Pix");
    expect(FORMAS_PAGAMENTO).toContain("Depósito");
  });
  it("depósito com Pix exige Banco, Agência e Conta Corrente", () => {
    const dados = { ...base, condicao_de_pagamento: "Depósito" as const, codigo_pix: "a@b.com" };
    for (const banco of [{}, { banco: "1", agencia: "2" }, { banco: "1", conta_corrente: "3" }, { agencia: "2", conta_corrente: "3" }]) {
      expect(validarDadosPagamento({ ...dados, ...banco }, false)).toEqual(["Preencha Banco, Agência e Conta Corrente."]);
    }
    expect(validarDadosPagamento({ ...dados, banco: "1", agencia: "2", conta_corrente: "3" }, false)).toEqual([]);
    expect(validarDadosPagamento({ ...dados, banco: "1", agencia: "2", conta_corrente: "3", codigo_pix: "" }, false)).toEqual([]);
  });
  it("preserva Pix antigo como Depósito e exige os dados bancários", () => {
    const raw = { ...base, condicao_de_pagamento: "Pagamento Pix", codigo_pix: "a@b.com", nome_favorecido: "Fulano" };
    const dados = getDadosPagamento({ dados_pagamento: raw });
    expect(dados).toEqual({ ...raw, condicao_de_pagamento: "Depósito" });
    expect(raw.condicao_de_pagamento).toBe("Pagamento Pix");
    expect(validarDadosPagamento(dados, false)).toEqual(["Preencha Banco, Agência e Conta Corrente."]);
  });
  it.each(["Depósito", "Pagamento Pix"])("envia %s com dados bancários e código Pix; bloqueia dados incompletos", (condicao) => {
    const card = { id: "1", empresa: "DMMC", unidade: "Porto Alegre", title: "Compra", data: {
      pedido_compra: { numero: "PC9311260001" }, departamento: "201", centro_custo_codigo: "2122", centro_custo_descricao: "TI",
      dados_pagamento: { ...base, condicao_de_pagamento: condicao, fornecedor: "Fornecedor", banco: "1", agencia: "2", conta_corrente: "3", codigo_pix: "a@b.com" },
    } };
    const result = montarCamposPipefy(card, "comprador@motormac.com.br");
    expect(result.pendencias).toEqual([]);
    expect(result.campos).toEqual(expect.arrayContaining([
      { field_id: "condi_o_de_pagamento", field_value: "Depósito" },
      { field_id: "banco", field_value: "1" }, { field_id: "ag_ncia", field_value: "2" },
      { field_id: "conta_corrente", field_value: "3" }, { field_id: "c_digo_pix", field_value: "a@b.com" },
    ]));
    const incompleto = { ...card, data: { ...card.data, dados_pagamento: { ...card.data.dados_pagamento, agencia: "" } } };
    expect(montarCamposPipefy(incompleto, "comprador@motormac.com.br").pendencias).toEqual(["Preencha Banco, Agência e Conta Corrente."]);
  });
  it("parcelado marcado exige parcelas; depósito parcelado não exige boleto", () => {
    const p = { ...base, condicao_de_pagamento: "Depósito" as const, banco: "1", agencia: "2", conta_corrente: "3", parcelado: true,
      parcelas_detalhe: [{ numero: 1, valor: "50", vencimento: "2026-12-01" }, { numero: 2, valor: "50", vencimento: "2027-01-01" }] };
    expect(validarDadosPagamento(p, false)).toEqual([]);
  });
});

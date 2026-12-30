import { describe, it, expect } from "vitest";
import {
  rotaSetorial,
  cardVisivelKanban,
  isSectoralSupportAccount,
  alternarFiltroExclusivo,
  proximoEstadoFiltro,
} from "./sectoral";

const aut = new Set(["1", "50"]);
describe("Compra Setorial", () => {
  it("roteia para o próprio comprador setorial só com todos os itens autorizados", () => {
    expect(rotaSetorial(true, ["1", "50"], aut)).toBe(true);
    expect(rotaSetorial(true, ["1", "1391"], aut)).toBe(false);
    expect(rotaSetorial(false, ["1"], aut)).toBe(false);
    expect(rotaSetorial(true, [], aut)).toBe(false);
  });
  it("comprador setorial vê só os próprios cards setoriais", () => {
    const o = { somenteSetorial: true, userId: "u1", incluirSetoriais: false };
    expect(cardVisivelKanban({ requester_id: "u1", data: { tipo_fluxo: "setorial" } }, o)).toBe(true);
    expect(cardVisivelKanban({ requester_id: "u2", data: { tipo_fluxo: "setorial" } }, o)).toBe(false);
    expect(cardVisivelKanban({ requester_id: "u1", data: {} }, o)).toBe(false);
  });
  it("time oficial oculta setoriais até marcar a opção", () => {
    const c = { requester_id: "u1", data: { tipo_fluxo: "setorial" } };
    expect(cardVisivelKanban(c, { somenteSetorial: false, userId: "x", incluirSetoriais: false })).toBe(false);
    expect(cardVisivelKanban(c, { somenteSetorial: false, userId: "x", incluirSetoriais: true })).toBe(true);
  });

  it("aplica regra dos três cliques e exclusão mútua entre Setoriais e Fretes", () => {
    expect(proximoEstadoFiltro("oculto")).toBe("incluir");
    expect(proximoEstadoFiltro("incluir")).toBe("somente");
    expect(proximoEstadoFiltro("somente")).toBe("oculto");

    const s1 = alternarFiltroExclusivo("setorial", { setorial: "oculto", frete: "oculto" });
    expect(s1).toEqual({ setorial: "incluir", frete: "oculto" });
    const s2 = alternarFiltroExclusivo("setorial", s1);
    expect(s2).toEqual({ setorial: "somente", frete: "oculto" });
    const f1 = alternarFiltroExclusivo("frete", s2);
    expect(f1).toEqual({ setorial: "oculto", frete: "incluir" });
    const f2 = alternarFiltroExclusivo("frete", f1);
    expect(f2).toEqual({ setorial: "oculto", frete: "somente" });
    const f3 = alternarFiltroExclusivo("frete", f2);
    expect(f3).toEqual({ setorial: "oculto", frete: "oculto" });
  });

  it("filtra compras comuns, setoriais e fretes conforme os três estados", () => {
    const comum = { requester_id: "u1", kind: "materiais", data: {} };
    const setorial = { requester_id: "u1", kind: "materiais", data: { tipo_fluxo: "setorial" } };
    const frete = { requester_id: "u1", kind: "frete", data: {} };
    const base = { somenteSetorial: false, userId: "x" };

    // Padrão: ambos ocultos (só compras comuns)
    expect(cardVisivelKanban(comum, { ...base, filtroSetorial: "oculto", filtroFrete: "oculto" })).toBe(true);
    expect(cardVisivelKanban(setorial, { ...base, filtroSetorial: "oculto", filtroFrete: "oculto" })).toBe(false);
    expect(cardVisivelKanban(frete, { ...base, filtroSetorial: "oculto", filtroFrete: "oculto" })).toBe(false);

    // Setoriais: 1 clique (incluir) e 2 cliques (somente)
    expect(cardVisivelKanban(comum, { ...base, filtroSetorial: "incluir", filtroFrete: "oculto" })).toBe(true);
    expect(cardVisivelKanban(setorial, { ...base, filtroSetorial: "incluir", filtroFrete: "oculto" })).toBe(true);
    expect(cardVisivelKanban(frete, { ...base, filtroSetorial: "incluir", filtroFrete: "oculto" })).toBe(false);
    expect(cardVisivelKanban(comum, { ...base, filtroSetorial: "somente", filtroFrete: "oculto" })).toBe(false);
    expect(cardVisivelKanban(setorial, { ...base, filtroSetorial: "somente", filtroFrete: "oculto" })).toBe(true);
    expect(cardVisivelKanban(frete, { ...base, filtroSetorial: "somente", filtroFrete: "oculto" })).toBe(false);

    // Fretes: 1 clique (incluir) e 2 cliques (somente)
    expect(cardVisivelKanban(comum, { ...base, filtroSetorial: "oculto", filtroFrete: "incluir" })).toBe(true);
    expect(cardVisivelKanban(setorial, { ...base, filtroSetorial: "oculto", filtroFrete: "incluir" })).toBe(false);
    expect(cardVisivelKanban(frete, { ...base, filtroSetorial: "oculto", filtroFrete: "incluir" })).toBe(true);
    expect(cardVisivelKanban(comum, { ...base, filtroSetorial: "oculto", filtroFrete: "somente" })).toBe(false);
    expect(cardVisivelKanban(setorial, { ...base, filtroSetorial: "oculto", filtroFrete: "somente" })).toBe(false);
    expect(cardVisivelKanban(frete, { ...base, filtroSetorial: "oculto", filtroFrete: "somente" })).toBe(true);
  });
});

describe("conta de suporte setorial", () => {
  it("somente compradorsetorial@motormac.com.br é a conta de suporte", () => {
    expect(isSectoralSupportAccount("CompradorSetorial@motormac.com.br ")).toBe(true);
    expect(isSectoralSupportAccount("danieli@motormac.com.br")).toBe(false);
    expect(isSectoralSupportAccount(null)).toBe(false);
  });
  it("vê os cards setoriais de todos os usuários, mas não os do time oficial", () => {
    const o = { somenteSetorial: true, userId: "u1", incluirSetoriais: false, verTodasSetoriais: true };
    expect(cardVisivelKanban({ requester_id: "u2", data: { tipo_fluxo: "setorial" } }, o)).toBe(true);
    expect(cardVisivelKanban({ requester_id: "u2", data: {} }, o)).toBe(false);
  });
  it("os demais compradores setoriais continuam vendo só os próprios cards", () => {
    const o = { somenteSetorial: true, userId: "u1", incluirSetoriais: false, verTodasSetoriais: false };
    expect(cardVisivelKanban({ requester_id: "u2", data: { tipo_fluxo: "setorial" } }, o)).toBe(false);
  });
});

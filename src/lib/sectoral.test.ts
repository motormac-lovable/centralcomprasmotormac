import { describe, it, expect } from "vitest";
import { rotaSetorial, cardVisivelKanban, isSectoralSupportAccount } from "./sectoral";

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

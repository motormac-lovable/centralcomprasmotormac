import { describe, expect, it } from "vitest";
import { perfilOperacional, restaurarUsuario, usuariosNaoExcluidos } from "./registered-users";

describe("perfil na edição de usuário", () => {
  it("mostra Aprovador para quem também é Administrador", () => {
    expect(perfilOperacional(["admin", "aprovador"])).toBe("aprovador");
  });
  it.each(["buyer", "comprador_setorial", "solicitante", "auditor"])("preserva o perfil %s junto do Administrador", (role) => {
    expect(perfilOperacional(["admin", role])).toBe(role);
  });
  it("não inventa um perfil para quem só tem Administrador", () => {
    expect(perfilOperacional(["admin"])).toBe("");
  });
  it("preserva a identificação do Proprietário", () => {
    expect(perfilOperacional(["owner", "admin", "aprovador"])).toBe("owner");
  });
});

describe("exclusão na lista de usuários", () => {
  const ana = { id: "ana", is_deleted: false };
  const bia = { id: "bia", is_deleted: false };

  it("oculta imediatamente o usuário em exclusão", () => {
    expect(usuariosNaoExcluidos([ana, bia], new Set(["ana"]))).toEqual([bia]);
  });
  it("não reintroduz a exclusão confirmada em uma resposta antiga", () => {
    const removed = new Set(["ana"]);
    expect(usuariosNaoExcluidos([ana, bia], removed)).toEqual([bia]);
    expect(usuariosNaoExcluidos([{ ...ana, is_deleted: false }, bia], removed)).toEqual([bia]);
  });
  it("oculta perfis excluídos mesmo sem exclusão local", () => {
    expect(usuariosNaoExcluidos([{ ...ana, is_deleted: true }, bia], new Set())).toEqual([bia]);
  });
  it("restaura a posição após falha sem perder alterações de outros usuários", () => {
    const updated = { ...bia, name: "Nome atualizado" };
    expect(restaurarUsuario([updated], ana, 0)).toEqual([ana, updated]);
    expect(usuariosNaoExcluidos(restaurarUsuario([bia], ana, 0), new Set())).toEqual([ana, bia]);
  });
  it("não duplica um usuário já restaurado por uma atualização", () => {
    expect(restaurarUsuario([ana, bia], ana, 0)).toEqual([ana, bia]);
  });
  it("não restaura um perfil já marcado como excluído", () => {
    expect(restaurarUsuario([bia], { ...ana, is_deleted: true }, 0)).toEqual([bia]);
  });
});
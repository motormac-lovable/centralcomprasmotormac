import { describe, it, expect } from "vitest";
import { shouldNotifyChat, countUnread, visibleUnread, avisoMovimentacao, avisoMensagem, notificacaoMensagem, sameBuyerName } from "./chat-notify";
import { MATERIAL_BUYERS, getCompradoraByCodigo } from "./apollo-buyers";

const card = { requester_id: "sol", assigned_to: null, buyer_name: "Ana Compras" };
const sol = { id: "sol", name: "Joao" }, comp = { id: "comp", name: "Ana Compras" }, apr = { id: "apr", name: "Gestor" };
describe("via dupla do chat", () => {
  it("solicitante escreve → só comprador", () => {
    expect(shouldNotifyChat(sol, comp, card)).toBe(true);
    expect(shouldNotifyChat(sol, apr, card)).toBe(false);
  });
  it("comprador escreve → só solicitante", () => {
    expect(shouldNotifyChat(comp, sol, card)).toBe(true);
    expect(shouldNotifyChat(comp, apr, card)).toBe(false);
  });
  it("terceiro escreve → ambos", () => {
    expect(shouldNotifyChat(apr, sol, card)).toBe(true);
    expect(shouldNotifyChat(apr, comp, card)).toBe(true);
  });
});

describe("não lidas por usuário", () => {
  const msgs = [
    { sender_id: "eu", created_at: "2026-12-18T10:00:00Z" },
    { sender_id: "outro", created_at: "2026-12-18T10:01:00Z" },
    { sender_id: "outro", created_at: "2026-12-18T10:05:00Z" },
  ];
  it("sem registro de leitura, todas as mensagens de terceiros contam; as próprias nunca", () => {
    expect(countUnread(msgs, "eu", null)).toBe(2);
  });
  it("conta só as posteriores à última leitura do próprio usuário", () => {
    expect(countUnread(msgs, "eu", "2026-12-18T10:02:00Z")).toBe(1);
    expect(countUnread(msgs, "eu", "2026-12-18T10:06:00Z")).toBe(0);
  });
  it("a leitura de um usuário não zera a de outro", () => {
    expect(countUnread(msgs, "terceiro", null)).toBe(3);
  });
  it("comprador conta apenas as conversas que enxerga", () => {
    const rows = [
      { card_id: "a", unread: 2, buyer_name: "Ana", i_sent: false },
      { card_id: "b", unread: 1, buyer_name: "Bia", i_sent: false },
      { card_id: "c", unread: 4, buyer_name: null, i_sent: false },
    ];
    expect([...visibleUnread(rows, { buyerOnly: true, fullName: "ana" }).keys()]).toEqual(["a", "c"]);
    expect(visibleUnread(rows, { buyerOnly: false, fullName: "ana" }).size).toBe(3);
  });
  it("reconhece nome abreviado ou com espaços extras nas mensagens e na lista padrão", () => {
    expect(sameBuyerName("Nathallia Freitas", "Nathallia Siqueira Freitas")).toBe(true);
    expect(sameBuyerName("Maria Eduarda ", "Maria Eduarda")).toBe(true);
    expect(sameBuyerName("Ana Paula", "Ana Clara")).toBe(false);
    const rows = [{ card_id: "n1", unread: 2, buyer_name: "Nathallia Freitas", i_sent: false }];
    expect([...visibleUnread(rows, { buyerOnly: true, fullName: "Nathallia Siqueira Freitas" }).keys()]).toEqual(["n1"]);
    expect(MATERIAL_BUYERS).toContain("Nathallia Siqueira Freitas");
    expect(MATERIAL_BUYERS).not.toContain("Nathallia Freitas");
    expect(getCompradoraByCodigo("31")).not.toBe("Nathallia Freitas");
  });
});

describe("textos dos avisos", () => {
  it("movimentações avisadas", () => {
    expect(avisoMovimentacao("em_cotacao", "123")?.corpo).toContain("entrou em cotação");
    expect(avisoMovimentacao("aguardando_aprovacao", "123")?.corpo).toContain("enviada para aprovação");
    expect(avisoMovimentacao("pedidos_gerados", "123", "PC9312260001")?.corpo).toBe(
      "A cotação da solicitação #123 foi aprovada. Pedido de Compra gerado: PC9312260001.",
    );
    expect(avisoMovimentacao("cotacoes_rejeitadas", "123")).toBeNull();
  });
  it("mensagens", () => {
    expect(avisoMensagem("123", "Ana", "Bom dia")).toEqual({ titulo: "Nova mensagem — Solicitação #123", corpo: 'Ana: "Bom dia"' });
    expect(notificacaoMensagem("Ana", sol, card)).toBe(
      "Olá, você possui novas mensagens de: Ana, na Central de Compras. Acesse as mensagens e interaja com o comprador.",
    );
    expect(notificacaoMensagem("Joao", comp, card)).toContain("interaja com o solicitante.");
  });
});

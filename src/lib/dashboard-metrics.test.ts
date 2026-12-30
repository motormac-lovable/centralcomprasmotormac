import { describe, expect, it } from "vitest";
import {
  estatistica, formatarDuracao, intervalo, linhaDoTempo, marcos, noPeriodo, tempoPorEtapa,
  temposDeResposta, transicoesDasObservacoes, DASHBOARD_DEFAULT_DATE_FROM,
} from "./dashboard-metrics";

const H = 3_600_000;
const t = (h: number) => new Date(Date.UTC(2026, 11, 10, 12) + h * H).toISOString();

describe("indicadores do dashboard", () => {
  it("lê as mudanças de etapa das observações já registradas", () => {
    const obs = [
      { at: t(1), text: '➡️ Movido para "Em cotação" por Fulana.' },
      { at: t(2), text: "👤 Campo Comprador atualizado para Fulana após movimentação na plataforma." },
      { at: t(3), text: '🔒 Movido para "Aguardando Aprovação" por Fulana. Card travado.' },
      { at: t(5), text: "✅ Cotação APROVADA pelo aprovador Beltrano. Fornecedor X." },
      { at: t(6), text: "➡️ Encaminhado para Pedidos Gerados pela desativação da coluna." },
      { at: t(7), text: '↩️ Solicitação movida de volta para "Em cotação" por Fulana.' },
      { at: t(8), text: "❌ Cotação rejeitada por Fulana. Motivo: preço." },
    ];
    expect(transicoesDasObservacoes(obs).map((x) => x.to)).toEqual([
      "em_cotacao", "aguardando_aprovacao", "pedidos_gerados", "pedidos_gerados", "em_cotacao", "cotacoes_rejeitadas",
    ]);
  });

  it("soma o tempo de cada etapa encerrada e não conta a etapa atual", () => {
    const card = { id: "c", status: "aguardando_aprovacao", created_at: t(0), observations: [
      { at: t(2), text: '➡️ Movido para "Em cotação" por A.' },
      { at: t(5), text: '➡️ Movido para "Aguardando Aprovação" por A.' },
    ] };
    const tempos = tempoPorEtapa(linhaDoTempo(card));
    expect(tempos).toEqual({ solicitacoes_abertas: 2 * H, em_cotacao: 3 * H });
  });

  it("prefere o registro automático de etapas e usa as observações só antes dele", () => {
    const card = { id: "c", status: "pedidos_gerados", created_at: t(0), observations: [
      { at: t(1), text: '➡️ Movido para "Em cotação" por A.' },
      { at: t(4.1), text: '➡️ Movido para "Aguardando Aprovação" por A.' },
    ] };
    const events = [
      { card_id: "c", from_status: "em_cotacao", to_status: "aguardando_aprovacao", changed_at: t(4) },
      { card_id: "c", from_status: "aguardando_aprovacao", to_status: "pedidos_gerados", changed_at: t(10) },
    ];
    expect(tempoPorEtapa(linhaDoTempo(card, events))).toEqual({
      solicitacoes_abertas: 1 * H, em_cotacao: 3 * H, aguardando_aprovacao: 6 * H,
    });
  });

  it("lote começa em Em Cotação", () => {
    const card = { id: "l", status: "em_cotacao", created_at: t(0), data: { lote_cotacao: { numero: 1, parent_id: "p", codigo_pai: "12202661", total_itens: 3, indices: [0] } }, observations: [] };
    expect(linhaDoTempo(card)[0]?.to).toBe("em_cotacao");
  });

  it("calcula os marcos de pedido, faturamento, recebimento e protocolo", () => {
    const card = { id: "c", status: "pedidos_gerados", created_at: t(0), observations: [
      { at: t(1), text: '➡️ Movido para "Aguardando Aprovação" por A.' },
    ], data: {
      aprovacao: { aprovado_em: t(3) }, pedido_compra: { gerado_em: t(4) },
      dados_pagamento: { updated_at: t(10) }, recebimento: { status: "confirmado", registrado_em: t(20) },
      protocolo_pipefy: { protocolado_em: t(21) },
    } };
    const m = marcos(card, linhaDoTempo(card));
    expect(intervalo(m.entradaAprovacao, m.aprovado)).toBe(2 * H);
    expect(intervalo(m.criado, m.pedido)).toBe(4 * H);
    expect(intervalo(m.pedido, m.docs)).toBe(6 * H);
    expect(intervalo(m.docs, m.recebido)).toBe(10 * H);
    expect(intervalo(m.pedido, m.protocolo)).toBe(17 * H);
  });

  it("pedido não concluído não gera lead time e intervalo invertido é ignorado", () => {
    const card = { id: "c", status: "em_cotacao", created_at: t(0), data: { pedido_compra: { gerado_em: t(4) } } };
    expect(marcos(card, linhaDoTempo(card)).pedido).toBeNull();
    expect(intervalo(10, 5)).toBeNull();
  });

  it("média e mediana ignoram valores ausentes e ficam vazias sem dados", () => {
    expect(estatistica([H, 3 * H, null, 8 * H])).toEqual({ n: 3, media: 4 * H, mediana: 3 * H });
    expect(estatistica([])).toEqual({ n: 0, media: null, mediana: null });
    expect(formatarDuracao(null)).toBe("Sem dados");
    expect(formatarDuracao(30 * 60_000)).toBe("30 min");
    expect(formatarDuracao(5 * H)).toBe("5,0 h");
    expect(formatarDuracao(72 * H)).toBe("3,0 dias");
  });

  it("mede a resposta do chat nos dois sentidos a partir da primeira mensagem sem resposta", () => {
    const msgs = [
      { card_id: "c", sender_id: "req", sender_role: "solicitante", created_at: t(0) },
      { card_id: "c", sender_id: "req", sender_role: "solicitante", created_at: t(1) },
      { card_id: "c", sender_id: "buy", sender_role: "comprador", created_at: t(3) },
      { card_id: "c", sender_id: "apr", sender_role: "aprovador", created_at: t(4) },
      { card_id: "c", sender_id: "req", sender_role: "solicitante", created_at: t(5) },
    ];
    expect(temposDeResposta(msgs, "req")).toEqual({ compradorParaSolicitante: [3 * H], solicitanteParaComprador: [2 * H] });
  });

  it("período começa em 07/12/2026 e respeita o dia de Brasília", () => {
    expect(DASHBOARD_DEFAULT_DATE_FROM).toBe("2026-12-07");
    expect(noPeriodo("2026-12-07T02:30:00Z", DASHBOARD_DEFAULT_DATE_FROM, "")).toBe(false); // 06/12 23:30 em Brasília
    expect(noPeriodo("2026-12-07T03:00:00Z", DASHBOARD_DEFAULT_DATE_FROM, "")).toBe(true);
    expect(noPeriodo("2026-12-20T15:00:00Z", "2026-12-07", "2026-12-19")).toBe(false);
  });
});

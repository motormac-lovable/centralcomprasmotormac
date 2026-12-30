import { KIND_LABEL, STATUS_COLUMNS } from "./cards";
import { codigoSolicitacao, lotInfo, lotItems } from "./quotation-lots";
import { rotuloPedido } from "./purchase-order-number";

type HistoryCard = {
  kind: keyof typeof KIND_LABEL;
  status: string;
  title?: string | null;
  codigo_unico?: string | null;
  numero_pedido_linx?: string | null;
  requester_email?: string | null;
  data?: unknown;
};

/** Presentation only: the stored title and each card's independent flow stay unchanged. */
export function tituloHistorico(card: HistoryCard): string {
  if (card.kind === "materiais" && lotInfo(card.data)) {
    const items = lotItems(card.data);
    const first = items[0];
    if (first?.descricao.trim()) {
      return `Materiais: ${first.descricao}${items.length > 1 ? ` (+${items.length - 1})` : ""}`;
    }
  }
  return card.title ?? "";
}

function normalizeSearch(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
}

/** Like Kanban, searches all loaded card data, never fetching outside the user's scope. */
export function historicoMatchesQuery(card: HistoryCard, query: string): boolean {
  const q = normalizeSearch(query);
  if (!q) return true;
  const parts = [
    KIND_LABEL[card.kind],
    STATUS_COLUMNS.find((status) => status.id === card.status)?.label ?? card.status,
    card.status.replace(/_/g, " "),
    tituloHistorico(card),
    codigoSolicitacao(card),
    rotuloPedido(card) ?? "",
    (card.requester_email ?? "").split("@")[0]?.replace(/[._-]+/g, " ") ?? "",
  ];
  try {
    parts.push(JSON.stringify(card));
  } catch {
    // Database cards are JSON; retain searchable presentation if passed invalid data.
  }
  return normalizeSearch(parts.join(" \u0001 ")).includes(q);
}
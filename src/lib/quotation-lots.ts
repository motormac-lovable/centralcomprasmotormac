export type LotInfo = {
  parent_id: string;
  numero: number;
  codigo_pai: string;
  total_itens: number;
  indices: number[];
};
export type LotItem = { codigo: string; descricao: string; quantidade: number; unidade: string };
export type LotPrice = { valor_unitario: number; valor_total: number };
export function lotInfo(data: unknown): LotInfo | null {
  if (!data || typeof data !== "object") return null;
  const v = (data as Record<string, unknown>)["lote_cotacao"];
  if (!v || typeof v !== "object") return null;
  const r = v as Record<string, unknown>;
  if (
    typeof r["parent_id"] !== "string" ||
    typeof r["numero"] !== "number" ||
    typeof r["codigo_pai"] !== "string" ||
    typeof r["total_itens"] !== "number" ||
    !Array.isArray(r["indices"])
  )
    return null;
  return {
    parent_id: r["parent_id"],
    numero: r["numero"],
    codigo_pai: r["codigo_pai"],
    total_itens: r["total_itens"],
    indices: r["indices"].filter((i): i is number => Number.isInteger(i)),
  };
}
export function splitParent(data: unknown): boolean {
  return !!data && typeof data === "object" && !!(data as Record<string, unknown>)["fracionamento"];
}
export function lotTitle(info: LotInfo): string {
  return `#${info.codigo_pai} - Lote ${info.numero}`;
}
export function lotItems(data: unknown): LotItem[] {
  const r = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const list =
    Array.isArray(r["itens"]) && r["itens"].length
      ? r["itens"]
      : Array.isArray(r["pecas"])
        ? r["pecas"]
        : [];
  return list.map((raw) => {
    const i = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const n = Number(String(i["quantidade"] ?? "1").replace(",", "."));
    return {
      codigo: String(i["codigo"] ?? i["pn"] ?? ""),
      descricao: String(i["material"] ?? i["descricao"] ?? i["especificacao"] ?? ""),
      quantidade: Number.isFinite(n) ? n : 0,
      unidade: String(i["unidadeMedida"] ?? i["unidade"] ?? "UN"),
    };
  });
}
/** Código exibido da solicitação: lotes mantêm "#CÓDIGO - Lote N" como rastro da solicitação original. */
export function codigoSolicitacao(card: { codigo_unico?: string | null; data?: unknown }): string {
  const info = lotInfo(card.data);
  return info ? lotTitle(info) : `#${card.codigo_unico ?? "—"}`;
}
/** Desmembramento exige ao menos 1 item selecionado e ao menos 1 item mantido na solicitação original. */
export function podeCriarLote(totalItens: number, selecionados: number[]): boolean {
  const validos = new Set(selecionados.filter((i) => Number.isInteger(i) && i >= 0 && i < totalItens));
  return validos.size > 0 && validos.size < totalItens;
}
export function calculateLotPrices(items: LotItem[], values: number[]): LotPrice[] {
  return items.map((it, idx) => ({
    valor_unitario: values[idx] ?? 0,
    valor_total: Math.round((values[idx] ?? 0) * it.quantidade * 100) / 100,
  }));
}
export function orderLotHistory<T extends { id: string; data: unknown; created_at: string }>(
  cards: T[],
): T[] {
  const children = new Map<string, T[]>();
  for (const c of cards) {
    const info = lotInfo(c.data);
    if (info) children.set(info.parent_id, [...(children.get(info.parent_id) ?? []), c]);
  }
  const ids = new Set(cards.map((c) => c.id));
  return cards
    .filter((c) => !lotInfo(c.data) || !ids.has(lotInfo(c.data)?.parent_id ?? ""))
    .flatMap((c) => [
      c,
      ...(children.get(c.id) ?? []).sort(
        (a, b) => (lotInfo(a.data)?.numero ?? 0) - (lotInfo(b.data)?.numero ?? 0),
      ),
    ]);
}

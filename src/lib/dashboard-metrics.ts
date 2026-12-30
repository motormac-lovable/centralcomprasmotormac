// Indicadores do Dashboard (browser-safe, somente leitura): nunca altera cards, status ou regras.
import { getFaturamento } from "./invoice-documents";
import { lotInfo } from "./quotation-lots";

export type DashStatus =
  | "solicitacoes_abertas" | "em_cotacao" | "aguardando_aprovacao"
  | "cotacoes_rejeitadas" | "pedidos_gerados";

export type DashCard = {
  id: string;
  status: string;
  created_at: string;
  requester_id?: string | null;
  buyer_name?: string | null;
  data?: unknown;
  observations?: unknown;
  suppliers?: unknown;
};
export type StatusEvent = { card_id: string; from_status: string | null; to_status: string; changed_at: string };
export type Transition = { at: number; to: DashStatus };
export type ChatMessage = { card_id: string; sender_id: string; sender_role?: string | null; created_at: string };
export type Stat = { n: number; media: number | null; mediana: number | null };

const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

const LABEL_STATUS: Record<string, DashStatus> = {
  "solicitacoes abertas": "solicitacoes_abertas",
  "em cotacao": "em_cotacao",
  "aguardando aprovacao": "aguardando_aprovacao",
  "cotacoes rejeitadas": "cotacoes_rejeitadas",
  "cotacoes aprovadas": "pedidos_gerados", // etapa desativada: equivale a Pedidos Gerados
  "pedidos gerados": "pedidos_gerados",
};

/** A etapa desativada "Cotações Aprovadas" conta como Pedidos Gerados. */
export function normalizarStatus(s: string | null | undefined): DashStatus | null {
  if (!s) return null;
  if (s === "cotacoes_aprovadas") return "pedidos_gerados";
  return (["solicitacoes_abertas", "em_cotacao", "aguardando_aprovacao", "cotacoes_rejeitadas", "pedidos_gerados"] as const)
    .find((x) => x === s) ?? null;
}

const ms = (iso: unknown): number | null => {
  if (typeof iso !== "string" || !iso) return null;
  const t = new Date(iso).getTime();
  return Number.isFinite(t) ? t : null;
};

const RE_MOVIDO = /(?:movid[oa](?: de volta)? para|encaminhad[oa] para)\s+"?([^".]+?)"?(?=\s+por\b|\s+pel[ao]\b|[".]|$)/i;

/** Lê as mudanças de etapa já registradas nas observações (histórico anterior ao registro automático). */
export function transicoesDasObservacoes(observations: unknown): Transition[] {
  if (!Array.isArray(observations)) return [];
  const out: Transition[] = [];
  for (const o of observations as Array<{ at?: unknown; text?: unknown }>) {
    const at = ms(o?.at);
    const text = typeof o?.text === "string" ? o.text : "";
    if (at === null || !text) continue;
    const m = RE_MOVIDO.exec(text);
    let to: DashStatus | undefined = m?.[1] ? LABEL_STATUS[semAcento(m[1])] : undefined;
    if (!to && /cota[çc][aã]o\s+aprovada/i.test(text)) to = "pedidos_gerados";
    if (!to && /cota[çc][aã]o\s+rejeitada/i.test(text)) to = "cotacoes_rejeitadas";
    if (to) out.push({ at, to });
  }
  return out;
}

/** Linha do tempo do card: registro automático quando existe; antes dele, as observações. */
export function linhaDoTempo(card: DashCard, events: StatusEvent[] = []): Transition[] {
  const criado = ms(card.created_at) ?? 0;
  const evs = events
    .map((e) => ({ at: ms(e.changed_at), to: normalizarStatus(e.to_status), from: normalizarStatus(e.from_status) }))
    .filter((e): e is { at: number; to: DashStatus; from: DashStatus | null } => e.at !== null && e.to !== null)
    .sort((a, b) => a.at - b.at);
  const primeiro = evs[0];
  const corte = primeiro ? primeiro.at : Infinity;
  const antigas = transicoesDasObservacoes(card.observations).filter((t) => t.at < corte).sort((a, b) => a.at - b.at);
  const inicial: DashStatus =
    antigas.length === 0 && primeiro?.from ? primeiro.from : lotInfo(card.data) ? "em_cotacao" : "solicitacoes_abertas";
  const bruto: Transition[] = [{ at: criado, to: inicial }, ...antigas, ...evs.map((e) => ({ at: e.at, to: e.to }))];
  const out: Transition[] = [];
  for (const t of bruto) {
    const ult = out[out.length - 1];
    if (ult && ult.to === t.to) continue;
    out.push({ at: Math.max(t.at, ult?.at ?? t.at), to: t.to });
  }
  return out;
}

/** Tempo (ms) somado em cada etapa, contando somente permanências já encerradas. */
export function tempoPorEtapa(timeline: Transition[]): Partial<Record<DashStatus, number>> {
  const out: Partial<Record<DashStatus, number>> = {};
  for (let i = 0; i < timeline.length - 1; i++) {
    const a = timeline[i], b = timeline[i + 1];
    if (!a || !b) continue;
    out[a.to] = (out[a.to] ?? 0) + (b.at - a.at);
  }
  return out;
}

export type Marcos = {
  criado: number;
  pedido: number | null;
  aprovado: number | null;
  entradaAprovacao: number | null;
  docs: number | null;
  recebido: number | null;
  protocolo: number | null;
};

/** Datas-chave do card, lidas das mesmas fontes já gravadas por cada etapa. */
export function marcos(card: DashCard, timeline: Transition[]): Marcos {
  const d = (card.data ?? {}) as Record<string, any>;
  const criado = ms(card.created_at) ?? 0;
  const noPedido = normalizarStatus(card.status) === "pedidos_gerados";
  const entradaPedido = [...timeline].reverse().find((t) => t.to === "pedidos_gerados")?.at ?? null;
  const aprovado = ms(d["aprovacao"]?.aprovado_em);
  const pedido = noPedido ? (ms(d["pedido_compra"]?.gerado_em) ?? entradaPedido ?? aprovado) : null;
  const limite = aprovado ?? pedido;
  const entradaAprovacao = limite === null ? null
    : [...timeline].reverse().find((t) => t.to === "aguardando_aprovacao" && t.at <= limite)?.at ?? null;
  const nfs = (getFaturamento(card.data).notas_fiscais ?? []).map((f) => ms(f.uploaded_at)).filter((x): x is number => x !== null);
  const docs = ms(d["dados_pagamento"]?.updated_at) ?? (nfs.length ? Math.min(...nfs) : null);
  const receb = d["recebimento"];
  return {
    criado, pedido, aprovado, entradaAprovacao,
    docs: pedido !== null ? docs : null,
    recebido: receb?.status === "confirmado" ? ms(receb.registrado_em) : null,
    protocolo: ms(d["protocolo_pipefy"]?.protocolado_em),
  };
}

/** Intervalo válido (fim depois do início); caso contrário não entra na média. */
export function intervalo(inicio: number | null, fim: number | null): number | null {
  return inicio !== null && fim !== null && fim >= inicio ? fim - inicio : null;
}

export function estatistica(valores: Array<number | null | undefined>): Stat {
  const v = valores.filter((x): x is number => typeof x === "number" && Number.isFinite(x) && x >= 0).sort((a, b) => a - b);
  if (v.length === 0) return { n: 0, media: null, mediana: null };
  const meio = Math.floor(v.length / 2);
  const mediana = v.length % 2 ? v[meio]! : (v[meio - 1]! + v[meio]!) / 2;
  return { n: v.length, media: v.reduce((a, b) => a + b, 0) / v.length, mediana };
}

/** Duração em pt-BR: minutos, horas ou dias corridos. */
export function formatarDuracao(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || !Number.isFinite(valor)) return "Sem dados";
  const min = valor / 60_000;
  if (min < 60) return `${Math.max(0, Math.round(min))} min`;
  const h = min / 60;
  const fmt = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return h < 48 ? `${fmt(h)} h` : `${fmt(h / 24)} dias`;
}

export type RespostasChat = { compradorParaSolicitante: number[]; solicitanteParaComprador: number[] };

/** Tempo entre a primeira mensagem sem resposta de um lado e a resposta do outro lado. */
export function temposDeResposta(messages: ChatMessage[], requesterId: string | null | undefined): RespostasChat {
  const out: RespostasChat = { compradorParaSolicitante: [], solicitanteParaComprador: [] };
  const lado = (m: ChatMessage): "solicitante" | "comprador" | null =>
    (requesterId && m.sender_id === requesterId) || m.sender_role === "solicitante" ? "solicitante"
      : m.sender_role === "comprador" ? "comprador" : null;
  const ordenadas = [...messages].sort((a, b) => (ms(a.created_at) ?? 0) - (ms(b.created_at) ?? 0));
  let pendente: { lado: "solicitante" | "comprador"; at: number } | null = null;
  for (const m of ordenadas) {
    const l = lado(m), at = ms(m.created_at);
    if (!l || at === null) continue;
    if (pendente && pendente.lado !== l) {
      (l === "comprador" ? out.compradorParaSolicitante : out.solicitanteParaComprador).push(at - pendente.at);
      pendente = { lado: l, at };
    } else if (!pendente) pendente = { lado: l, at };
  }
  return out;
}

/** Data (AAAA-MM-DD) no horário de Brasília. */
export function diaBrasilia(iso: string | number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" })
    .format(new Date(iso));
}

/** Período pela data de abertura; limites vazios não filtram. */
export function noPeriodo(createdAt: string, de: string, ate: string): boolean {
  const dia = diaBrasilia(createdAt);
  return (!de || dia >= de) && (!ate || dia <= ate);
}

export const DASHBOARD_DEFAULT_DATE_FROM = "2026-12-07";

// Comprador nativo dos cards em "Solicitações Abertas" (browser-safe).
// Reclassificação nativa só nessa coluna; desativação setorial inclui Em Cotação.
import { supabase } from "@/integrations/supabase/client";
import { isCardSetorial } from "@/lib/sectoral";

export type BuyerLookup = (codigo: string) => string | null;
export type OpenCard = { id?: string; kind: string; status: string; buyer_name: string | null; data: unknown; observations?: unknown };

const same = (a?: string | null, b?: string | null) =>
  (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();

export function codigosDoCard(data: unknown): string[] {
  const itens = data && typeof data === "object" ? (data as Record<string, unknown>)["itens"] : null;
  if (!Array.isArray(itens)) return [];
  return itens.map((i) => String((i as { codigo?: unknown } | null)?.codigo ?? "").trim()).filter(Boolean);
}

/** Mesmo critério da abertura: o comprador do primeiro item que tiver comprador definido. */
export function compradorNativo(data: unknown, lookup: BuyerLookup): string | null {
  for (const c of codigosDoCard(data)) { const b = lookup(c); if (b) return b; }
  return null;
}

const abertoDeMateriais = (c: OpenCard) => c.kind === "materiais" && c.status === "solicitacoes_abertas";

/**
 * Reclassificação de material: devolve o novo comprador do card, ou null quando nada muda.
 * Só troca a atribuição nativa (campo vazio ou igual ao comprador nativo anterior);
 * um comprador que assumiu o card manualmente e as compras setoriais são preservados.
 */
export function novoCompradorAberto(card: OpenCard, antes: BuyerLookup, depois: BuyerLookup): string | null {
  if (!abertoDeMateriais(card) || isCardSetorial(card.data)) return null;
  const novo = compradorNativo(card.data, depois);
  if (!novo || same(novo, card.buyer_name)) return null;
  const atual = (card.buyer_name ?? "").trim();
  if (atual && !same(atual, compradorNativo(card.data, antes))) return null;
  return novo;
}

const etapasDevolucaoSetorial = ["solicitacoes_abertas", "em_cotacao"] as const;

/** Material desativado: cards em Solicitações Abertas ou Em Cotação voltam ao time oficial. */
export function saiDoFluxoSetorial(card: OpenCard, desativados: Set<string>): boolean {
  return card.kind === "materiais" && etapasDevolucaoSetorial.some((etapa) => etapa === card.status)
    && isCardSetorial(card.data) && codigosDoCard(card.data).some((c) => desativados.has(c));
}

async function cardsAbertos(etapas: readonly (typeof etapasDevolucaoSetorial)[number][] = ["solicitacoes_abertas"]): Promise<Array<OpenCard & { id: string }>> {
  const out: Array<OpenCard & { id: string }> = [];
  for (let from = 0; ; from += 500) {
    const { data, error } = await supabase.from("kanban_cards")
      .select("id,kind,status,buyer_name,data,observations")
      .in("status", etapas).eq("kind", "materiais")
      .order("id").range(from, from + 499);
    if (error) throw error;
    out.push(...((data ?? []) as Array<OpenCard & { id: string }>));
    if (!data || data.length < 500) break;
  }
  return out;
}

const comNota = (obs: unknown, text: string) =>
  [...(Array.isArray(obs) ? obs : []), { at: new Date().toISOString(), author: "Sistema", text }];

/** Aplica a reclassificação aos cards em Solicitações Abertas. Devolve quantos foram atualizados. */
export async function sincronizarCompradorAbertas(codigos: string[], antes: BuyerLookup, depois: BuyerLookup): Promise<number> {
  const alvo = new Set(codigos);
  let n = 0;
  for (const card of await cardsAbertos()) {
    if (!codigosDoCard(card.data).some((c) => alvo.has(c))) continue;
    const novo = novoCompradorAberto(card, antes, depois);
    if (!novo) continue;
    const { data, error } = await supabase.from("kanban_cards").update({
      buyer_name: novo, buyer_assigned_at: new Date().toISOString(),
      observations: comNota(card.observations, `👤 Campo Comprador atualizado para ${novo} pela reclassificação do material em "Materiais por Comprador".`) as never,
    }).eq("id", card.id).eq("status", "solicitacoes_abertas").select("id");
    if (error) throw error;
    n += data?.length ?? 0;
  }
  return n;
}

/** Devolve cards abertos/em cotação ao comprador oficial, sem mudar a etapa. */
export async function devolverSetoriaisAbertas(desativados: string[], lookup: BuyerLookup): Promise<number> {
  const set = new Set(desativados);
  let n = 0;
  for (const card of await cardsAbertos(etapasDevolucaoSetorial)) {
    if (!saiDoFluxoSetorial(card, set)) continue;
    const { tipo_fluxo: _removido, ...resto } = (card.data ?? {}) as Record<string, unknown>;
    const novo = compradorNativo(card.data, lookup);
    const { data, error } = await supabase.from("kanban_cards").update({
      data: resto as never, buyer_name: novo, assigned_to: null,
      buyer_assigned_at: novo ? new Date().toISOString() : null,
      observations: comNota(card.observations, `🔁 Material desativado para Compra Setorial: solicitação encaminhada ao time de Compras${novo ? ` (comprador ${novo})` : ""}.`) as never,
    }).eq("id", card.id).eq("status", card.status === "em_cotacao" ? "em_cotacao" : "solicitacoes_abertas").select("id");
    if (error) throw error;
    n += data?.length ?? 0;
  }
  return n;
}

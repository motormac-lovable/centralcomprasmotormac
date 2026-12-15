// Compra Setorial: regras browser-safe. O banco (validate_sectoral_flow) confere a mesma regra no envio.
import { supabase } from "@/integrations/supabase/client";

let AUTORIZADOS = new Set<string>();

export async function loadSectoralFlags(): Promise<Set<string>> {
  const out = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await (supabase as any).from("sectoral_material_flags")
      .select("codigo").eq("autorizado", true).range(from, from + 999);
    if (error) throw error;
    for (const r of data ?? []) out.add(String(r.codigo));
    if (!data || data.length < 1000) break;
  }
  AUTORIZADOS = out;
  return out;
}

/** Setorial somente quando o solicitante é Comprador Setorial e TODOS os itens estão autorizados. */
export function rotaSetorial(isSetorial: boolean, codigos: Array<string | undefined>, autorizados: Set<string> = AUTORIZADOS): boolean {
  const cs = codigos.map((c) => String(c ?? "").trim());
  return isSetorial && cs.length > 0 && cs.every((c) => c !== "" && autorizados.has(c));
}

export const isCardSetorial = (data: unknown) =>
  !!data && typeof data === "object" && (data as Record<string, unknown>).tipo_fluxo === "setorial";

/** Conta de teste/suporte: única conta setorial que enxerga as compras setoriais de todos os usuários. */
export const SECTORAL_SUPPORT_EMAIL = "compradorsetorial@motormac.com.br";

export const isSectoralSupportAccount = (email?: string | null) =>
  !!email && email.trim().toLowerCase() === SECTORAL_SUPPORT_EMAIL;

/** Visibilidade no Kanban: setorial vê só os próprios cards setoriais (a conta de suporte vê todos os setoriais); time oficial escolhe incluir setoriais. */
export function cardVisivelKanban(
  card: { requester_id: string | null; data: unknown },
  opts: { somenteSetorial: boolean; userId: string | null; incluirSetoriais: boolean; verTodasSetoriais?: boolean },
): boolean {
  const setorial = isCardSetorial(card.data);
  if (opts.somenteSetorial && opts.verTodasSetoriais) return setorial;
  if (opts.somenteSetorial) return setorial && !!opts.userId && card.requester_id === opts.userId;
  return opts.incluirSetoriais || !setorial;
}

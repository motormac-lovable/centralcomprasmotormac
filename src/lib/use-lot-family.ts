import { useCallback, useEffect, useId, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { lotInfo } from "./quotation-lots";
export type LotCard = Database["public"]["Tables"]["kanban_cards"]["Row"];
export type FamilyLot = Database["public"]["Tables"]["quotation_lots"]["Row"] & { card: LotCard };
export function useLotFamily(card: { id: string; data: unknown }) {
  const parentId = lotInfo(card.data)?.parent_id ?? card.id;
  const [lots, setLots] = useState<FamilyLot[]>([]);
  const [parent, setParent] = useState<LotCard | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const request = useRef(0);
  const instance = useId();
  const refresh = useCallback(async () => {
    const version = ++request.current;
    const { data: links, error: failure } = await supabase
      .from("quotation_lots")
      .select("*")
      .eq("parent_id", parentId)
      .order("numero");
    if (version !== request.current) return;
    if (failure) {
      setLoading(false);
      setError("Não foi possível consultar os lotes.");
      return;
    }
    const { data: cards, error: readError } = await supabase
      .from("kanban_cards")
      .select("*")
      .in("id", [parentId, ...(links ?? []).map((l) => l.child_id)]);
    if (version !== request.current) return;
    if (readError) {
      setLoading(false);
      setError("Não foi possível consultar as compras dos lotes.");
      return;
    }
    setError("");
    setLoading(false);
    setParent(cards?.find((c) => c.id === parentId) ?? null);
    setLots(
      (links ?? []).flatMap((l) => {
        const c = cards?.find((c) => c.id === l.child_id);
        return c ? [{ ...l, card: c }] : [];
      }),
    );
  }, [parentId]);
  useEffect(() => {
    setLots([]);
    setLoading(true);
    setParent(null);
    void refresh();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const reload = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void refresh(), 200);
    };
    const ch = supabase
      .channel(`lot-family-${instance}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "kanban_cards" }, reload)
      .subscribe();
    window.addEventListener("focus", reload);
    return () => {
      request.current++;
      clearTimeout(timer);
      void supabase.removeChannel(ch);
      window.removeEventListener("focus", reload);
    };
  }, [refresh, instance]);
  return { lots, parent, error, refresh, loading };
}

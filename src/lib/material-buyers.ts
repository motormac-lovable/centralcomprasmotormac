import { supabase } from "@/integrations/supabase/client";
import { setMaterialBuyerOverrides } from "@/lib/apollo-buyers";

/** Carrega as reclassificações de material→compradora e aplica ao mapa usado na atribuição. */
export async function loadMaterialBuyerOverrides(): Promise<Record<string, string>> {
  const map: Record<string, string> = {};
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("material_buyer_overrides").select("codigo,buyer_name").range(from, from + 999);
    if (error) throw error;
    for (const r of data ?? []) map[r.codigo] = r.buyer_name;
    if (!data || data.length < 1000) break;
  }
  setMaterialBuyerOverrides(map);
  return map;
}

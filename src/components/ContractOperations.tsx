import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { executarAcaoContrato } from "@/lib/contratos.functions";
import { translateError } from "@/lib/error-messages";
import type { Database } from "@/integrations/supabase/types";
type Card = Database["public"]["Tables"]["kanban_cards"]["Row"];
export function ContractOperations({ card, editable, onChanged }: { card: Card; editable: boolean; onChanged: (card: Card) => void }) {
  const run = useServerFn(executarAcaoContrato);
  const [busy, setBusy] = useState(false);
  const data = card.data as Record<string, unknown>;
  const act = async (action: "enviar" | "apollo") => {
    setBusy(true);
    try {
      const r = await run({ data: { cardId: card.id, action } });
      onChanged(r.card);
      toast.success(action === "enviar" ? "Contrato enviado para Aprovação da Diretoria." : "Lançamento no Apollo registrado.");
      if (r.aviso) toast.warning(r.aviso);
    } catch (e) { toast.error(translateError(e, "Não foi possível atualizar o contrato.")); }
    finally { setBusy(false); }
  };
  if (card.kind !== "contratos") return null;
  if (card.status === "solicitacoes_abertas") return editable ? <section className="border-t pt-4"><Button className="h-auto whitespace-normal text-left" disabled={busy} onClick={() => act("enviar")}><Send className="h-4 w-4 shrink-0" />{busy ? "Enviando…" : "Enviar para Aprovação da Diretoria"}</Button></section> : null;
  if (card.status !== "pedidos_gerados") return null;
  const done = data.contrato_lancado_apollo === true;
  return <section className="border-t py-4">
    <label className="flex items-center gap-3 font-semibold text-sm cursor-pointer"><Checkbox checked={done} disabled={!editable || busy || done} onCheckedChange={(checked) => { if (checked === true) void act("apollo"); }} />Contrato lançado no Apollo</label>
    {done && typeof data.contrato_lancado_apollo_em === "string" && <p className="mt-2 text-xs text-muted-foreground">{new Date(data.contrato_lancado_apollo_em).toLocaleString("pt-BR")}</p>}
  </section>;
}
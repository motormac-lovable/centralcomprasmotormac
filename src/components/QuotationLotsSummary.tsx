import { Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLotFamily, type LotCard } from "@/lib/use-lot-family";
import { lotInfo, lotTitle } from "@/lib/quotation-lots";
import { STATUS_COLUMNS } from "@/lib/cards";

/** Rastro do desmembramento: só atalhos de consulta; cada lote é um card independente. */
export function QuotationLotsSummary({
  card,
  onOpen,
}: {
  card: { id: string; data: unknown };
  onOpen: (c: LotCard) => void;
}) {
  const info = lotInfo(card.data);
  const { lots, parent } = useLotFamily(card);
  if (info) {
    return (
      <section className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/20 px-3 py-2 text-sm">
        <span>
          Lote criado a partir da solicitação <strong>#{info.codigo_pai}</strong>.
        </span>
        {parent && (
          <Button variant="outline" size="sm" onClick={() => onOpen(parent)}>
            <Eye className="size-4" /> Abrir solicitação original
          </Button>
        )}
      </section>
    );
  }
  if (!lots.length) return null;
  return (
    <section className="space-y-2 rounded-lg border bg-muted/20 px-3 py-2">
      <h3 className="text-sm font-semibold">Lotes criados a partir desta solicitação</h3>
      <div className="flex flex-wrap gap-2">
        {lots.map((l) => {
          const lote = lotInfo(l.card.data);
          return (
            <Button key={l.id} variant="outline" size="sm" onClick={() => onOpen(l.card)}>
              <Eye className="size-4" /> {lote ? lotTitle(lote) : `Lote ${l.numero}`} ·{" "}
              {STATUS_COLUMNS.find((s) => s.id === l.card.status)?.label ?? l.card.status}
            </Button>
          );
        })}
      </div>
    </section>
  );
}

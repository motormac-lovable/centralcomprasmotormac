import { Download, Eye } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useLotFamily, type LotCard } from "@/lib/use-lot-family";
import { lotItems, lotInfo, lotTitle } from "@/lib/quotation-lots";
import { quotationMapPDF } from "@/lib/quotation-map-pdf";
import { generatePurchaseOrderPDF, nomeArquivoPedido, parseBRL } from "@/lib/purchase-order-pdf";
import { pedidoCompraInfo } from "@/lib/purchase-order-number";
import { STATUS_COLUMNS } from "@/lib/cards";
export function QuotationLotsSummary({
  card,
  onOpen,
}: {
  card: { id: string; data: unknown };
  onOpen: (c: LotCard) => void;
}) {
  const { lots, parent, error } = useLotFamily(card);
  if (!lots.length && !lotInfo(card.data) && !error) return null;
  const map = (c: LotCard, view: boolean) => {
    try {
      const { doc, name } = quotationMapPDF(c);
      if (view) {
        const url = URL.createObjectURL(doc.output("blob"));
        window.open(url, "_blank", "noopener,noreferrer");
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      } else doc.save(name);
    } catch {
      toast.error("Não foi possível gerar o mapa comparativo.");
    }
  };
  return (
    <section className="space-y-3">
      <h3 className="text-sm font-semibold">
        Resumo de Lotes, Mapas Comparativos e Pedidos Gerados
      </h3>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {lotInfo(card.data) && parent && (
        <Button variant="outline" size="sm" onClick={() => onOpen(parent)}>
          <Eye className="size-4" /> Solicitação original #{parent.codigo_unico}
        </Button>
      )}
      {lots.map((l) => {
        const info = lotInfo(l.card.data);
        const pc = pedidoCompraInfo(l.card.data);
        const suppliers = Array.isArray(l.card.suppliers)
          ? (l.card.suppliers as Record<string, unknown>[])
          : [];
        const winner = suppliers.find((s) => s["chosen"] === true);
        return (
          <article key={l.id} className="border rounded-lg p-3 space-y-2">
            <div className="flex justify-between gap-2 flex-wrap">
              <strong className="text-sm">{info ? lotTitle(info) : `Lote ${l.numero}`}</strong>
              <span className="text-xs text-muted-foreground">
                {STATUS_COLUMNS.find((s) => s.id === l.card.status)?.label}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              {winner
                ? `${String(winner["fornecedor"])} · ${parseBRL(winner["valor"]).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`
                : "Fornecedor ainda não definido"}{" "}
              · {new Date(l.created_at).toLocaleString("pt-BR")}
            </p>
            <ul className="text-xs space-y-1">
              {lotItems(l.card.data).map((it, i) => (
                <li key={i}>
                  {it.codigo} — {it.descricao} · {it.quantidade} {it.unidade}
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => onOpen(l.card)}>
                <Eye className="size-4" /> Abrir lote
              </Button>
              <Button
                size="icon"
                variant="ghost"
                title="Visualizar mapa comparativo do lote"
                aria-label={`Visualizar mapa do Lote ${l.numero}`}
                onClick={() => map(l.card, true)}
              >
                <Eye className="size-4" />
              </Button>
              <Button size="sm" variant="outline" onClick={() => map(l.card, false)}>
                <Download className="size-4" /> Mapa comparativo
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={!pc?.numero}
                onClick={() => {
                  if (pc?.numero)
                    generatePurchaseOrderPDF(
                      l.card,
                      pc.numero,
                      pc.gerado_em ? new Date(pc.gerado_em) : new Date(l.card.status_changed_at),
                    ).save(nomeArquivoPedido(pc.numero));
                }}
              >
                <Download className="size-4" /> {pc?.numero ?? "Pedido em emissão"}
              </Button>
            </div>
          </article>
        );
      })}
    </section>
  );
}

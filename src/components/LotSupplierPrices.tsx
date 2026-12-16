import { useEffect, useState, useRef } from "react";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { calculateLotPrices, lotItems, type LotPrice } from "@/lib/quotation-lots";
import type { Supplier, Attachment } from "@/lib/cards";
import { centavos, formatarBRL, totalItensComFrete } from "@/lib/supplier-freight";
type LotSupplier = Supplier & { itens_lote?: LotPrice[]; proposta_path?: string };
export function LotSupplierPrices({
  data,
  suppliers,
  attachments,
  readOnly,
  onChange,
  optional = false,
}: {
  data: unknown;
  suppliers: Supplier[];
  attachments: Attachment[];
  readOnly: boolean;
  onChange: (s: Supplier) => Promise<void>;
  optional?: boolean;
}) {
  return (
    <section className="space-y-3">
      <h3 className="text-sm font-semibold">Valores dos itens por fornecedor{optional && <span className="ml-2 text-xs font-normal text-muted-foreground">(opcional — se preenchidos, aparecem no Pedido de Compra)</span>}</h3>
      {suppliers.map((s) => (
        <SupplierPrices
          key={s.id}
          data={data}
          supplier={s}
          attachments={attachments}
          readOnly={readOnly}
          onChange={onChange}
          optional={optional}
        />
      ))}
    </section>
  );
}
function SupplierPrices({
  data,
  supplier,
  attachments,
  readOnly,
  onChange,
  optional,
}: {
  data: unknown;
  supplier: LotSupplier;
  attachments: Attachment[];
  readOnly: boolean;
  onChange: (s: Supplier) => Promise<void>;
  optional: boolean;
}) {
  const items = lotItems(data);
  const [values, setValues] = useState<number[]>(() =>
    items.map((_, i) => supplier.itens_lote?.[i]?.valor_unitario ?? 0),
  );
  const [proposal, setProposal] = useState(supplier.proposta_path ?? "");
  const [busy, setBusy] = useState(false);
  const prices = calculateLotPrices(items, values);
  const total = prices.reduce((s, p) => s + p.valor_total, 0);
  const dirty = useRef(false);
  const savedPrices = JSON.stringify(supplier.itens_lote ?? []);
  useEffect(() => {
    if (dirty.current) return;
    const saved = JSON.parse(savedPrices) as LotPrice[];
    setValues(items.map((_, i) => saved[i]?.valor_unitario ?? 0));
    setProposal(supplier.proposta_path ?? "");
  }, [savedPrices, supplier.proposta_path]);
  return (
    <article className="border rounded-lg p-3 space-y-3">
      <div className="flex justify-between flex-wrap gap-2 text-sm">
        <strong>{supplier.fornecedor}</strong>
        <span>
          {total.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
          {centavos(supplier.frete) > 0 && <span className="text-muted-foreground"> + frete {formatarBRL(centavos(supplier.frete))}</span>}
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-muted-foreground">
              <th className="text-left py-2">Item</th>
              <th className="text-right p-2">Qtd.</th>
              <th className="text-right p-2">Unitário (R$)</th>
              <th className="text-right p-2">Total (R$)</th>
            </tr>
          </thead>
          <tbody>
            {items.map((it, i) => (
              <tr key={i} className="border-t">
                <td className="py-2 min-w-32">
                  {it.codigo} — {it.descricao}
                </td>
                <td className="p-2 text-right">{it.quantidade}</td>
                <td className="p-2">
                  <input
                    aria-label={`Valor unitário ${supplier.fornecedor} item ${i + 1}`}
                    type="number"
                    min="0"
                    step="0.0001"
                    disabled={readOnly}
                    value={values[i] || ""}
                    onChange={(e) => {
                      dirty.current = true;
                      setValues((v) => v.map((x, j) => (j === i ? Number(e.target.value) : x)));
                    }}
                    className="border rounded-md bg-background p-2 w-28 text-right float-right"
                  />
                </td>
                <td className="p-2">
                  <input
                    aria-label={`Valor total ${supplier.fornecedor} item ${i + 1}`}
                    type="number"
                    min="0"
                    step="0.01"
                    disabled={readOnly}
                    value={prices[i]?.valor_total || ""}
                    onChange={(e) => {
                      dirty.current = true;
                      setValues((v) =>
                        v.map((x, j) =>
                          j === i && it.quantidade > 0 ? Number(e.target.value) / it.quantidade : x,
                        ),
                      );
                    }}
                    className="border rounded-md bg-background p-2 w-28 text-right float-right"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex gap-2 flex-wrap">
        {!optional && <select
          aria-label={`Proposta de ${supplier.fornecedor}`}
          value={proposal}
          disabled={readOnly}
          onChange={(e) => {
            dirty.current = true;
            setProposal(e.target.value);
          }}
          className="border rounded-md p-2 bg-background text-xs max-w-full flex-1"
        >
          <option value="">Proposta comercial deste fornecedor…</option>
          {attachments.map((a) => (
            <option key={a.path} value={a.path}>
              {a.name}
            </option>
          ))}
        </select>}
        {!readOnly && (
          <Button
            size="sm"
            disabled={busy || (optional ? !dirty.current : prices.some((p) => p.valor_unitario <= 0) || !proposal)}
            onClick={async () => {
              setBusy(true);
              try {
                if (optional) {
                  const complete = prices.every((p) => p.valor_unitario > 0);
                  const filled = prices.some((p) => p.valor_unitario > 0);
                  const next = { ...supplier, valor: complete ? totalItensComFrete(total, supplier.frete) : supplier.valor } as LotSupplier;
                  if (filled) next.itens_lote = prices; else delete next.itens_lote;
                  await onChange(next);
                  dirty.current = false;
                  return;
                }
                await onChange({
                  ...supplier,
                  valor: totalItensComFrete(total, supplier.frete),
                  itens_lote: prices,
                  proposta_path: proposal,
                } as LotSupplier);
                dirty.current = false;
              } finally {
                setBusy(false);
              }
            }}
          >
            <Save className="size-4" /> Salvar valores
          </Button>
        )}
      </div>
    </article>
  );
}

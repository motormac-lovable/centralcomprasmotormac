import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { lotInfo, lotItems, type LotPrice } from "./quotation-lots";
import { textoPdf } from "./purchase-order-pdf";
export function quotationMapPDF(card: { title: string; data: unknown; suppliers: unknown }) {
  const doc = new jsPDF();
  const items = lotItems(card.data);
  const info = lotInfo(card.data);
  doc.setFontSize(16);
  doc.text(textoPdf(card.title), 14, 16);
  doc.setFontSize(10);
  doc.text("Mapa Comparativo do Lote", 14, 23);
  const suppliers = (Array.isArray(card.suppliers) ? card.suppliers : []) as Record<
    string,
    unknown
  >[];
  autoTable(doc, {
    startY: 30,
    head: [["Fornecedor", "Item", "Quantidade", "Unitário (R$)", "Total (R$)"]],
    body: suppliers.flatMap((s) =>
      items.map((it, i) => {
        const prices = Array.isArray(s["itens_lote"]) ? (s["itens_lote"] as LotPrice[]) : [];
        const price = prices[i];
        return [
          textoPdf(s["fornecedor"]) + (s["chosen"] ? " (Escolhido)" : ""),
          textoPdf(`${it.codigo} - ${it.descricao}`),
          `${it.quantidade} ${it.unidade}`,
          price?.valor_unitario.toLocaleString("pt-BR", { minimumFractionDigits: 2 }) ?? "—",
          price?.valor_total.toLocaleString("pt-BR", { minimumFractionDigits: 2 }) ?? "—",
        ];
      }),
    ),
    styles: { fontSize: 8 },
    theme: "grid",
  });
  const y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  autoTable(doc, {
    startY: y,
    head: [["Fornecedor", "Total", "Prazo", "Condição"]],
    body: suppliers.map((s) => [
      textoPdf(s["fornecedor"]),
      textoPdf(s["valor"]),
      textoPdf(s["prazo"]),
      textoPdf(s["condicao"]),
    ]),
    styles: { fontSize: 8 },
    theme: "grid",
  });
  return { doc, name: `Mapa_Solicitacao_${info?.codigo_pai ?? ""}_Lote_${info?.numero ?? ""}.pdf` };
}

// Frete do mapa comparativo: o valor total gravado em Supplier.valor = produtos + frete.
export function centavos(v: string | undefined | null): number {
  if (!v) return 0;
  const s = v.replace(/[^\d,.-]/g, "");
  if (!s) return 0;
  const normal = s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s;
  const n = Number(normal);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

export function formatarBRL(c: number): string {
  return (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function totalComFrete(produtos: string, frete: string): string {
  return formatarBRL(centavos(produtos) + centavos(frete));
}

/** Troca o frete mantendo o valor dos produtos: o total acompanha a diferença. */
export function ajustarTotalPorFrete(valorAtual: string, freteAnterior: string | undefined, novoFrete: string): string {
  return formatarBRL(centavos(valorAtual) - centavos(freteAnterior) + centavos(novoFrete));
}

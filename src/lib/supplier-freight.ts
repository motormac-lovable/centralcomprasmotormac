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

/** Total gravado ao salvar valores por item: soma dos itens + frete já informado no fornecedor. */
export function totalItensComFrete(totalItens: number, frete: string | undefined | null): string {
  return ((Math.round(totalItens * 100) + centavos(frete)) / 100).toFixed(2);
}

/**
 * Frete (em centavos) a discriminar no Pedido de Compra. Retorna 0 quando não há frete,
 * quando ele não cabe no total ou quando os valores por item (todos preenchidos) somados
 * ao frete não fecham com o total — caso de registros antigos em que o frete foi perdido.
 */
export function freteDiscriminado(total: string, frete: string | undefined | null, totaisItens: number[] = []): number {
  const f = centavos(frete);
  const t = centavos(total);
  if (f <= 0 || f > t) return 0;
  const completos = totaisItens.length > 0 && totaisItens.every((v) => v > 0);
  if (completos && Math.abs(totaisItens.reduce((s, v) => s + Math.round(v * 100), 0) + f - t) > 1) return 0;
  return f;
}

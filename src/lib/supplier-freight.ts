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
 * Frete e total (em centavos) do Pedido de Compra. O frete lançado sempre compõe o total:
 * normalmente já está dentro do valor gravado; quando o valor gravado é só a soma dos itens
 * (registro em que o frete ficou de fora), o frete é somado por cima.
 */
export function fretePedido(total: string, frete: string | undefined | null, totaisItens: number[] = []): { frete: number; total: number } {
  const f = centavos(frete);
  const t = centavos(total);
  if (f <= 0) return { frete: 0, total: t };
  const completos = totaisItens.length > 0 && totaisItens.every((v) => v > 0);
  const soma = totaisItens.reduce((a, v) => a + Math.round(v * 100), 0);
  if (completos && Math.abs(soma - t) <= 1) return { frete: f, total: t + f };
  if (f > t) return { frete: 0, total: t };
  return { frete: f, total: t };
}

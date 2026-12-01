/** Regras de Rateio entre centros de custo (browser-safe, testável). Não se aplica a Contratos. */
export const RATEIO_EXTENSOES = [".xls", ".xlsx", ".doc", ".docx", ".pdf", ".jpg", ".jpeg", ".png"] as const;
export const RATEIO_ACCEPT = RATEIO_EXTENSOES.join(",");
export const RATEIO_CATEGORIA = "Documento de Rateio";

export type RateioArquivo = { name: string; path: string; size?: number; type?: string };

export function rateioPermitido(kind: string | null | undefined): boolean {
  return kind !== "contratos";
}

export function extensaoRateioValida(nome: string): boolean {
  const n = nome.toLowerCase();
  return RATEIO_EXTENSOES.some((e) => n.endsWith(e));
}

/** Rateio vale só quando marcado, fora de Contratos e com documento persistido. */
export function getRateio(data: unknown, kind?: string | null): RateioArquivo | null {
  const d = (data ?? {}) as Record<string, any>;
  if (d.tem_rateio !== true || !rateioPermitido(kind)) return null;
  const a = d.rateio_arquivo;
  return a && typeof a.path === "string" && a.path && typeof a.name === "string" ? (a as RateioArquivo) : null;
}

export function temRateio(data: unknown, kind?: string | null): boolean {
  return getRateio(data, kind) !== null;
}

/** Janela do histórico do Solicitante: somente os últimos N dias (busca filtra dentro dela). */
export const DIAS_HISTORICO_SOLICITANTE = 30;

export function inicioHistoricoSolicitante(corteIso: string, agora: Date = new Date()): string {
  const limite = new Date(agora.getTime() - DIAS_HISTORICO_SOLICITANTE * 86_400_000);
  return limite.toISOString() > corteIso ? limite.toISOString() : corteIso;
}

/**
 * Regras de rejeição de cotação no Kanban.
 *
 * A justificativa é obrigatória e vem sempre da interface: o arrasto direto do
 * card para a coluna "Cotações Rejeitadas" é bloqueado, e a movimentação só
 * acontece com o motivo digitado na tela.
 */

export const REJECTION_DRAG_MESSAGE =
  "Para rejeitar uma cotação, abra a solicitação e informe a justificativa obrigatória.";

export const REJECTION_MOTIVO_MESSAGE =
  "Informe a justificativa para rejeitar a solicitação.";

/** Retorna a mensagem de bloqueio quando não há justificativa digitada na interface. */
export function rejectionMotivoError(motivo?: string): string | null {
  return motivo && motivo.trim().length > 0 ? null : REJECTION_MOTIVO_MESSAGE;
}

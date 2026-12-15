import { exigeBoleto } from "./pagamento";
import { getFaturamento } from "@/lib/invoice-documents";

export type RecebimentoStatus = "neutro" | "aguardando_docs" | "pendente_aceite" | "confirmado" | "problema";

export type Recebimento = {
  status: "confirmado" | "problema";
  estrelas: number;
  sugestao?: string | null;
  relato?: string | null;
  registrado_em: string;
  registrado_por: string;
};

export const SUGESTAO_MAX = 500;
export const RELATO_MAX = 1000;

export function getRecebimento(data: unknown): Recebimento | null {
  const r = (data as { recebimento?: Recebimento } | null)?.recebimento;
  return r && (r.status === "confirmado" || r.status === "problema") ? r : null;
}

export function hasDocumentosFiscaisCompletos(data: unknown): boolean {
  const f = getFaturamento(data);
  // Boleto só é exigido quando a forma de pagamento salva é Boleto (sem dados salvos, segue exigindo).
  const pg = (data as any)?.dados_pagamento;
  const precisaBoleto = !pg?.condicao_de_pagamento || exigeBoleto(pg);
  return (f.notas_fiscais?.length ?? 0) > 0 && (!precisaBoleto || (f.boletos?.length ?? 0) > 0);
}

/** Estado da célula de Recebimento — decisão final congela o estado. */
export function recebimentoStatus(card: { status: string; data: unknown }): RecebimentoStatus {
  const r = getRecebimento(card.data);
  if (r) return r.status;
  if (card.status !== "pedidos_gerados") return "neutro";
  // Liberado ao solicitante só depois que Compras salvar os dados de pagamento.
  const pg = (card.data as any)?.dados_pagamento;
  return hasDocumentosFiscaisCompletos(card.data) && pg?.condicao_de_pagamento ? "pendente_aceite" : "aguardando_docs";
}

/** Nota padrão: 5 estrelas quando o solicitante não escolher. */
export function notaFinal(estrelas: number): number {
  return estrelas >= 1 && estrelas <= 5 ? Math.round(estrelas) : 5;
}

/** Vínculo do comprador responsável, compartilhado pela tela e pelo servidor. */
export function compradorResponsavel(p: {
  userId: string | null | undefined;
  assignedTo: string | null | undefined;
  fullName: string | null | undefined;
  buyerName: string | null | undefined;
}): boolean {
  if (p.userId && p.assignedTo === p.userId) return true;
  const nome = (p.fullName ?? "").trim().toLocaleLowerCase("pt-BR");
  return !!nome && nome === (p.buyerName ?? "").trim().toLocaleLowerCase("pt-BR");
}

/** Preserva autoridades existentes; comprador oficial recebe qualquer compra e
 *  comprador setorial apenas solicitações próprias ou sob sua responsabilidade.
 *  A única exceção é a conta de suporte identificada pela interface e pelo servidor,
 *  e somente quando o card pertence ao fluxo setorial. */
export function podeRegistrarRecebimento(p: {
  isRequester: boolean;
  isOfficialBuyer?: boolean;
  isSectoralBuyer?: boolean;
  isSectoralSupport?: boolean;
  isSectoralCard?: boolean;
  isResponsibleBuyer?: boolean;
  isOwner: boolean;
  isAdmin: boolean;
  isApprover: boolean;
  approverDepartments: string[];
  centroCustoDescricao?: string | null;
}): boolean {
  const suporteSetorial = p.isSectoralBuyer && p.isSectoralSupport && p.isSectoralCard;
  if (p.isRequester || p.isOwner || p.isAdmin || p.isOfficialBuyer || (p.isSectoralBuyer && p.isResponsibleBuyer) || suporteSetorial) return true;
  const cc = (p.centroCustoDescricao ?? "").trim().toUpperCase();
  return p.isApprover && !!cc && p.approverDepartments.some((d) => d.trim().toUpperCase() === cc);
}

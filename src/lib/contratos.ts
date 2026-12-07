export const TIPOS_CONTRATO = ["Contrato novo", "Contrato novo sem documento físico", "Aditivo de contrato", "Retificação de saldo de contrato"] as const;
export const DIRETORIA_EMAIL = "vanessa@motormac.com.br";
export function regrasContrato(tipo: string) {
  return {
    anteriorObrigatorio: ["Aditivo de contrato", "Retificação de saldo de contrato", "Aditivo", "Retificação"].includes(tipo),
    anexoObrigatorio: ["Contrato novo", "Aditivo de contrato", "Aditivo"].includes(tipo),
    financeiroDispensado: ["Retificação de saldo de contrato", "Retificação"].includes(tipo),
  };
}
export function contratoDiretoria(card: { kind: string; data: unknown }): boolean {
  const d = card.data as Record<string, unknown> | null;
  return card.kind === "contratos" && d?.aprovacao_diretoria === true;
}
export function podeDecidirContrato(card: { kind: string; data: unknown }, autoridade: { isDirector: boolean; isOwner: boolean }): boolean {
  if (!contratoDiretoria(card)) return false;
  if (autoridade.isDirector) return true;
  if (!autoridade.isOwner) return false;
  const d = card.data as Record<string, unknown>;
  return ["Contrato novo sem documento físico", "Retificação de saldo de contrato", "Retificação"].includes(String(d.tipo ?? ""));
}
export function contratoAguardandoApollo(card: { kind: string; status: string; data: unknown }): boolean {
  const d = card.data as Record<string, unknown> | null;
  return card.kind === "contratos" && card.status === "pedidos_gerados" && d?.contrato_lancado_apollo !== true;
}
export function dadosContrato(data: unknown): Array<[string, string]> {
  const d = (data ?? {}) as Record<string, unknown>;
  const campos = {
    tipo: "Tipo de solicitação", objeto: "Objeto do contrato", contratoAnterior: "Número do contrato anterior",
    razaoSocial: "Razão social do fornecedor", cnpjFornecedor: "CNPJ do fornecedor",
    nome: "Solicitante", email: "E-mail do solicitante", telefone: "Telefone / ramal",
    empresa: "Empresa", unidade: "Unidade", centro_custo_descricao: "Centro de Custo",
    dataInicio: "Data de início", dataFim: "Data de término", valorMensal: "Valor mensal", valorTotal: "Valor total",
    nomeGestor: "Gestor responsável", validacaoGestor: "Validação do gestor", validacaoJuridica: "Parecer jurídico",
  };
  return Object.entries(campos).map(([key, label]) => [label, String(d[key] ?? "Não informado")]);
}
// Rótulos e formatação de exibição dos campos livres do card (somente apresentação).
export const CAMPOS_OCULTOS_EXIBICAO = new Set(["declaracao"]);

const ROTULOS: Record<string, string> = {
  tipo: "Tipo de solicitação", objeto: "Objeto do contrato", contratoAnterior: "Nº do contrato anterior",
  razaoSocial: "Razão social do fornecedor", cnpjFornecedor: "CNPJ do fornecedor",
  dataInicio: "Data de início", dataFim: "Data de término", valorMensal: "Valor mensal", valorTotal: "Valor total",
  nomeGestor: "Gestor responsável", validacaoGestor: "Validação do gestor", validacaoJuridica: "Validação jurídica",
  validacaoFinanceira: "Validação financeira", justificativa: "Justificativa", observacoes: "Observações",
};

export function rotuloCampo(chave: string): string {
  if (ROTULOS[chave]) return ROTULOS[chave];
  const t = chave.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function valorCampo(v: unknown): string {
  if (v === true) return "Sim";
  if (v === false) return "Não";
  if (v == null || v === "") return "—";
  const s = typeof v === "object" ? JSON.stringify(v) : String(v);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : s;
}

export const GRUPOS_CONTRATO: Array<{ titulo: string; chaves: string[] }> = [
  { titulo: "Contrato", chaves: ["tipo", "objeto", "contratoAnterior"] },
  { titulo: "Fornecedor", chaves: ["razaoSocial", "cnpjFornecedor"] },
  { titulo: "Vigência e valores", chaves: ["dataInicio", "dataFim", "valorMensal", "valorTotal"] },
  { titulo: "Governança", chaves: ["nomeGestor", "validacaoGestor", "validacaoJuridica", "validacaoFinanceira"] },
];

export const CAMPOS_INTERNOS_CONTRATO = new Set([
  "fluxo_contrato_diretoria", "aprovacao_diretoria", "diretoria_email", "contrato_comprador_id",
  "contrato_enviado_diretoria_em", "contrato_aprovado_diretoria_em", "contrato_lancado_apollo",
  "contrato_lancado_apollo_em", "contrato_decisao_autoridade",
]);

const CAMPOS_CONTRATO_EXIBIDOS_SEPARADAMENTE = new Set([
  "nome", "telefone", "email", "unidade", "empresa", "centro_custo_codigo", "centro_custo_descricao",
  "tem_rateio", "rateio_arquivo", "itens", "files", "volumesList",
]);

// Fonte única para o card e a aprovação: nenhum dado livre preenchido pelo solicitante é omitido.
export function camposContratoVisiveis(data: unknown): Array<[string, unknown]> {
  const d = (data ?? {}) as Record<string, unknown>;
  return Object.entries(d).filter(([key]) =>
    !CAMPOS_OCULTOS_EXIBICAO.has(key) &&
    !CAMPOS_INTERNOS_CONTRATO.has(key) &&
    !CAMPOS_CONTRATO_EXIBIDOS_SEPARADAMENTE.has(key)
  );
}

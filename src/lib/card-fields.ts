// Rótulos e formatação de exibição dos campos livres do card (somente apresentação).
export const CAMPOS_OCULTOS_EXIBICAO = new Set(["declaracao"]);

const ROTULOS: Record<string, string> = {
  tipo: "Tipo de solicitação", objeto: "Objeto do contrato", contratoAnterior: "Nº do contrato anterior",
  razaoSocial: "Razão social do fornecedor", cnpjFornecedor: "CNPJ do fornecedor",
  dataInicio: "Data de início", dataFim: "Data de término", valorMensal: "Valor mensal", valorTotal: "Valor total",
  nomeGestor: "Gestor responsável", validacaoGestor: "Validação do gestor", validacaoJuridica: "Validação jurídica",
  validacaoFinanceira: "Validação financeira", justificativa: "Justificativa", observacoes: "Observações",
  aprovacao: "Aprovação", descricao: "Descrição", indicacoes: "Indicações", faturamento: "Faturamento",
  recebimento: "Recebimento", compliance: "Compliance", origem: "Origem",
};

const SUBROTULOS: Record<string, string> = {
  aprovador: "aprovado por", aprovado_em: "em", fornecedor_escolhido: "fornecedor escolhido", valor: "valor",
  justificativa_fornecedor_unico: "justificativa de fornecedor único", autor: "por", registrado_em: "em",
  texto: "", justificativa: "justificativa", status: "situação", nota: "avaliação", avaliacao: "avaliação",
  comentario: "comentário", sugestao: "sugestão", registrado_por: "registrado por", chave_xml: "chave XML",
  atualizado_em: "atualizado em", atualizado_por: "atualizado por", nome: "nome", cnpj: "CNPJ",
  email: "e-mail", telefone: "telefone", name: "arquivo", size: "tamanho",
};
const OCULTOS_OBJ = /(^id$|_id$|^path$|storage|^via_|bucket|mime|type$)/i;
const VALORES: Record<string, string> = { confirmado: "Confirmado", nao_confirmado: "Não confirmado", pendente: "Pendente" };

function fmtData(s: string): string | null {
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
    const d = new Date(s);
    if (!isNaN(d.getTime())) return d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }).replace(",", " às");
  }
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : null;
}

function fmtEscalar(k: string, v: unknown): string {
  if (v === true) return "sim";
  if (v === false) return "não";
  if (typeof v === "number" && /valor/i.test(k)) return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  if (typeof v === "number" && /size|tamanho/i.test(k)) return v > 1048576 ? `${(v / 1048576).toFixed(1)} MB` : `${Math.round(v / 1024)} KB`;
  if (typeof v === "number" && /nota|avaliacao|estrela/i.test(k)) return `${v} de 5 estrelas`;
  const s = String(v);
  return fmtData(s) ?? VALORES[s] ?? s;
}

function vazio(v: unknown): boolean {
  if (v == null || v === "") return true;
  if (Array.isArray(v)) return v.every(vazio);
  if (typeof v === "object") return Object.entries(v as object).every(([k, x]) => OCULTOS_OBJ.test(k) || vazio(x));
  return false;
}

function textoNatural(v: unknown): string {
  if (Array.isArray(v)) {
    const itens = v.filter((x) => !vazio(x)).map(textoNatural);
    return itens.length ? itens.join("\n") : "Nenhuma informação registrada";
  }
  if (v && typeof v === "object") {
    const partes = Object.entries(v as Record<string, unknown>)
      .filter(([k, x]) => !OCULTOS_OBJ.test(k) && !vazio(x))
      .map(([k, x]) => {
        const val = typeof x === "object" ? textoNatural(x) : fmtEscalar(k, x);
        const r = SUBROTULOS[k] ?? rotuloCampo(k).toLowerCase();
        return r ? `${r.charAt(0).toUpperCase() + r.slice(1)}: ${val}` : val;
      });
    return partes.length ? partes.join("\n") : "Nenhuma informação registrada";
  }
  return fmtEscalar("", v);
}

export function rotuloCampo(chave: string): string {
  if (ROTULOS[chave]) return ROTULOS[chave];
  const t = chave.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function valorCampo(v: unknown): string {
  if (v === true) return "Sim";
  if (v === false) return "Não";
  if (v == null || v === "") return "—";
  if (typeof v === "object") return textoNatural(v);
  const s = String(v);
  return fmtData(s) ?? s;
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

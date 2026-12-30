/**
 * De/Para Central de Compras → formulário Pipefy (protocolo de documentos de pagamento).
 * Módulo puro e browser-safe: usado pela tela de Protocolo e pela server function.
 * Regras extraídas da planilha depara-pipefy-central-compras.xlsx (versão 3) validada pelo usuário.
 */
import { FILIAIS_FISCAIS, resolverFilialFiscal } from "./filiais-fiscais";

export type SetorPipefy =
  | "Tecnologia da Informação" | "Marketing" | "DP" | "RH" | "Financeiro" | "Contabilidade"
  | "Controladoria" | "Geradores" | "JCB" | "Peças" | "Engenharia" | "Compras"
  | "Segurança do trabalho" | "Oficina" | "Frota" | "NEST" | "Administrativo";

// Ordem importa quando um código aparece em mais de um setor (ex.: 172/213/222 em JCB e Peças; 182 em JCB e Oficina):
// vale o primeiro setor listado na planilha.
const SETOR_POR_DEPARTAMENTO: [SetorPipefy, number[]][] = [
  ["Tecnologia da Informação", [201]],
  ["Marketing", [186]],
  ["RH", [203]], // DP e RH usam o mesmo departamento 203; RH é o padrão
  ["Financeiro", [199]],
  ["Contabilidade", [207]],
  ["Controladoria", [200]],
  ["Geradores", [39, 82, 62, 72, 53, 36, 83, 84, 103, 153, 106, 85, 50]],
  ["JCB", [171, 173, 172, 197, 174, 213, 182, 221, 194, 222, 177]],
  ["Peças", [86, 41, 209, 158, 240, 167, 160, 159, 252, 260]],
  ["Engenharia", [204, 299]],
  ["Compras", [250]],
  ["Segurança do trabalho", [205]],
  ["Oficina", [2, 15, 42, 5, 142, 76, 77, 78, 79, 80, 81, 116, 8]],
  ["NEST", [198]],
  ["Administrativo", [46, 6, 90]],
];

export function setorPipefy(departamentoCodigo: string | number | null | undefined): SetorPipefy | null {
  const n = Number(String(departamentoCodigo ?? "").trim());
  if (!Number.isFinite(n) || n <= 0) return null;
  for (const [setor, codigos] of SETOR_POR_DEPARTAMENTO) if (codigos.includes(n)) return setor;
  return null;
}

/** Rótulo exato da opção no formulário público Pipefy por CNPJ (dados fiscais vêm da base única FILIAIS_FISCAIS). */
const OPCAO_PIPEFY_POR_CNPJ: Record<string, string> = {
  "90.627.332/0001-93": "2.1 MATRIZ",
  "90.627.332/0006-06": "2.2 SÃO JOSÉ/SC",
  "90.627.332/0005-17": "2.3 COLOMBO/PR",
  "90.627.332/0007-89": "2.4 SÃO GABRIEL/RS",
  "90.627.332/0008-60": "2.5 MARINGA/PR",
  "90.627.332/0009-40": "2.6 CHAPECÓ/SC",
  "90.627.332/0011-65": "2.7 PASSO FUNDO/RS",
  "51.292.751/0001-60": "19.1 SV PARTS POA/RS",
  "51.292.751/0002-40": "19.2 - SV PARTS SJ/SC",
  "51.292.751/0003-21": "19. 3 - SV PARTS COL/PR",
  "51.292.751/0006-74": "19.4 - SV PARTS PF/RS",
  "51.292.751/0005-93": "19.5 - SV PARTS MG/PR",
  "51.292.751/0004-02": "19.6 - SV PARTS CHAP/SC",
  "35.217.337/0001-30": "121 NEST POA",
  "35.217.337/0002-10": "122 NEST SJO",
};

function opcaoPipefyDaFilial(empresa: string, cnpj: string): string | null {
  if (empresa === "MALB") return "MALB";
  return OPCAO_PIPEFY_POR_CNPJ[cnpj] ?? null;
}

/** Empresa Pipefy derivada da base única FILIAIS_FISCAIS. */
export const EMPRESAS_PIPEFY: { opcao: string; cnpj: string; empresa: string; unidade: string }[] = FILIAIS_FISCAIS.flatMap((f) => {
  const opcao = opcaoPipefyDaFilial(f.empresa, f.cnpj);
  return opcao ? [{ opcao, cnpj: f.cnpj, empresa: f.empresa, unidade: f.unidade }] : [];
});

export function empresaPipefy(empresa: string | null | undefined, unidade: string | null | undefined) {
  const filial = resolverFilialFiscal(empresa, unidade)
    ?? ((empresa ?? "").trim().toLowerCase().startsWith("malb") ? resolverFilialFiscal("MALB", "Porto Alegre") : null);
  if (!filial) return null;
  const opcao = opcaoPipefyDaFilial(filial.empresa, filial.cnpj);
  return opcao ? { opcao, cnpj: filial.cnpj, empresa: filial.empresa, unidade: filial.unidade } : null;
}

const CC_PIPEFY: [string, string[]][] = [
  ["Máquinas Chicago", ["2158", "2358", "2658", "2258"]],
  ["Peças Chigado", ["19503"]],
  ["Peças Cummins", ["2203", "2103", "2603", "2303", "2403", "2503", "2703", "19103", "19203", "19303", "19403"]],
  ["Peças JCB", ["2142", "2742", "2242", "2642"]],
  ["Oficina Cummins", ["2604", "2504", "2704", "2507", "2404", "2607", "2104"]],
  ["Oficina JCB", ["2143", "2743", "2643", "2243"]],
  ["Segurança do trabalho", ["2124", "2224", "2324", "2624", "2524", "2724", "2424", "19424", "19524", "19224", "19324", "19624"]],
  ["Geradores", ["2108", "2308", "2208", "2218", "12208"]],
  ["Motores", ["2202", "2102", "12201", "2302", "12101"]],
  ["SV Parts - 1900", ["1900", "19101"]],
  ["2122 - Tecnologia da Informação", ["2122"]],
];
export const CC_OUTRO = "Outro, qual?";

/** Centro de custo Pipefy. NEST (DMMC) nunca é usado; 700/701 só com o CNPJ NEST correspondente. */
export function centroCustoPipefy(codigo: string | null | undefined, descricao: string | null | undefined, cnpj?: string | null) {
  const c = String(codigo ?? "").trim();
  const d = String(descricao ?? "").trim();
  const completo = c && d ? `${c} - ${d}` : c || d;
  if (c === "700" && cnpj === resolverFilialFiscal("NEST", "Porto Alegre")?.cnpj) return { centro_de_custo: "201 NEST POA", outro_centro_de_custo: null };
  if (c === "701" && cnpj === resolverFilialFiscal("NEST", "São José")?.cnpj) return { centro_de_custo: "202 NEST SJO", outro_centro_de_custo: null };
  for (const [opcao, codigos] of CC_PIPEFY) if (codigos.includes(c)) return { centro_de_custo: opcao, outro_centro_de_custo: null };
  return { centro_de_custo: CC_OUTRO, outro_centro_de_custo: completo || null };
}

/** Base única de empresas e filiais fiscais (Lista_Filiais_Empresas-v4.xlsx). */
export type FilialFiscal = {
  empresa: "DMMC" | "MALB" | "MEI" | "SV PARTS";
  unidade: string;
  razaoSocial: string;
  cnpj: string;
  ie: string;
  endereco: string;
};

export const MSG_EMPRESA_CIDADE_INCOMPATIVEL = "A empresa e a cidade são incompatíveis.";

const DMMC = "DISTRIBUIDORA MERIDIONAL DE MOTORES CUMMINS LTDA";
const MALB = "MOTORMAC ADMINISTRACAO E LOCACAO DE BENS LTDA";
const NEST = "NEST INOVACAO EM ENERGIA LTDA";
const SVP = "SV PARTS COMERCIO DE PECAS LTDA";

export const FILIAIS_FISCAIS: FilialFiscal[] = [
  { empresa: "DMMC", unidade: "Porto Alegre", razaoSocial: DMMC, cnpj: "90.627.332/0001-93", ie: "096/0992405", endereco: "Av. Assis Brasil, 11000, Bairro Sarandi, Porto Alegre/RS, CEP 91140-000" },
  { empresa: "DMMC", unidade: "São José", razaoSocial: DMMC, cnpj: "90.627.332/0006-06", ie: "254/944159", endereco: "Rua Vidal Procopio Lohn, 160, Bairro Fazenda Santo Antônio, São José/SC, CEP 88104-810" },
  { empresa: "DMMC", unidade: "Colombo", razaoSocial: DMMC, cnpj: "90.627.332/0005-17", ie: "10303447-70", endereco: "Rua Abel Scuissiato, 3020, Bairro Atuba, Colombo/PR, CEP 83408-280" },
  { empresa: "DMMC", unidade: "São Gabriel", razaoSocial: DMMC, cnpj: "90.627.332/0007-89", ie: "120/0114881", endereco: "Av. Antonio Trilha, 977 sala 01, Bairro Centro, São Gabriel/RS, CEP 97300-000" },
  { empresa: "DMMC", unidade: "Maringá", razaoSocial: DMMC, cnpj: "90.627.332/0008-60", ie: "90666361-91", endereco: "Av. Pref Synclair Sambatti, 5004, Bairro Jardim Universo, Maringá/PR, CEP 87060-460" },
  { empresa: "DMMC", unidade: "Chapecó", razaoSocial: DMMC, cnpj: "90.627.332/0009-40", ie: "257350217", endereco: "Rua Valdemiro Belinski, 655, Anexo E, Bairro Trevo, Chapecó/SC, CEP 89810-829" },
  { empresa: "DMMC", unidade: "Passo Fundo", razaoSocial: DMMC, cnpj: "90.627.332/0011-65", ie: "091/0414050", endereco: "Rua Aloncio de Camargo, 1358, Bairro Integração, Passo Fundo/RS, CEP 99032-040" },
  { empresa: "MEI", unidade: "Porto Alegre", razaoSocial: NEST, cnpj: "35.217.337/0001-30", ie: "096/3792318", endereco: "Av. Assis Brasil, 11000, Bairro Sarandi, Porto Alegre/RS, CEP 91140-000" },
  { empresa: "MEI", unidade: "São José", razaoSocial: NEST, cnpj: "35.217.337/0002-10", ie: "260785890", endereco: "Rua Vidal Procopio Lohn, 160, Bairro Fazenda Santo Antônio, São José/SC, CEP 88104-810" },
  { empresa: "MALB", unidade: "Porto Alegre", razaoSocial: MALB, cnpj: "13.856.334/0001-03", ie: "096/3433636", endereco: "AV FERNANDO FERRARI, 6299, Bairro Anchieta, Porto Alegre/RS, CEP 90.200-041" },
  { empresa: "MALB", unidade: "São José", razaoSocial: MALB, cnpj: "13.856.334/0002-94", ie: "Isento", endereco: "ROD BR 101 KM 212, Bairro DISTRITO INDUSTRIAL, São José/SC, CEP 88.104-800" },
  { empresa: "MALB", unidade: "Colombo", razaoSocial: MALB, cnpj: "13.856.334/0003-75", ie: "Isento", endereco: "Rua Abel Scuissiato, 3020, Bairro Atuba, Colombo/PR, CEP 83408-280" },
  { empresa: "SV PARTS", unidade: "Porto Alegre", razaoSocial: SVP, cnpj: "51.292.751/0001-60", ie: "096/3969412", endereco: "Av. Assis Brasil, 11000, Bairro Sarandi, Porto Alegre/RS, CEP 91140-000" },
  { empresa: "SV PARTS", unidade: "São José", razaoSocial: SVP, cnpj: "51.292.751/0002-40", ie: "262499835", endereco: "Rod BR 101 Km 210, Km 212, SALA A, Bairro Área Industrial, São José/SC, CEP 88104-801" },
  { empresa: "SV PARTS", unidade: "Colombo", razaoSocial: SVP, cnpj: "51.292.751/0003-21", ie: "91024120-68", endereco: "Rua Abel Scuissiato, 3020, Bairro Atuba, Colombo/PR, CEP 83408-280" },
  { empresa: "SV PARTS", unidade: "Passo Fundo", razaoSocial: SVP, cnpj: "51.292.751/0006-74", ie: "091/0423644", endereco: "Rua Aloncio de Camargo, 1358, Bairro Integração, Passo Fundo/RS, CEP 99032-041" },
  { empresa: "SV PARTS", unidade: "Chapecó", razaoSocial: SVP, cnpj: "51.292.751/0004-02", ie: "263444406", endereco: "Rua Valdemiro Belinski, 655, Anexo F, Bairro Trevo, Chapecó/SC, CEP 89810-829" },
  { empresa: "SV PARTS", unidade: "Maringá", razaoSocial: SVP, cnpj: "51.292.751/0005-93", ie: "911.29737-00", endereco: "Av. Pref Synclair Sambatti, 5004, Bairro Jardim Universo, Maringá/PR, CEP 87060-461" },
];

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

function empresaCanonica(empresa: string): FilialFiscal["empresa"] | null {
  const e = norm(empresa);
  if (!e) return null;
  if (e.startsWith("dmmc") || e.includes("cummins")) return "DMMC";
  if (e.startsWith("malb") || e.includes("locacao")) return "MALB";
  if (e.startsWith("mei") || e.includes("nest")) return "MEI";
  if (e.replace(/\s/g, "").startsWith("svparts")) return "SV PARTS";
  return null;
}

/** Resolve a filial pela combinação Empresa + Unidade do card (aceita variações como "Chapeco" ou "Passo Fundo/RS"). */
export function resolverFilialFiscal(empresa?: string | null, unidade?: string | null): FilialFiscal | null {
  const emp = empresaCanonica(empresa ?? "");
  const uni = norm(unidade ?? "");
  if (!emp || !uni) return null;
  return FILIAIS_FISCAIS.find((f) => f.empresa === emp && uni.startsWith(norm(f.unidade))) ?? null;
}

/** Verifica se a combinação Empresa + Unidade (cidade) existe na base única de filiais. */
export function isCombinacaoEmpresaUnidadeValida(empresa?: string | null, unidade?: string | null): boolean {
  return resolverFilialFiscal(empresa, unidade) !== null;
}

import { Field, inputCls } from "./FormShell";
import { maskPhone } from "@/lib/masks";
import { CentroCustoPicker } from "./CentroCustoPicker";
import { isCentroCustoValido } from "@/lib/centros-de-custo";
import { isCombinacaoEmpresaUnidadeValida, MSG_EMPRESA_CIDADE_INCOMPATIVEL } from "@/lib/filiais-fiscais";
import { extensaoRateioValida, RATEIO_ACCEPT } from "@/lib/rateio";
import { FileUpload, type PickedFile } from "./FileUpload";
import { toast } from "sonner";

export const UNIDADES = [
  "Porto Alegre",
  "São José",
  "Colombo",
  "Maringá",
  "Chapecó",
  "São Gabriel",
  "Passo Fundo",
];

export const EMPRESAS = ["NEST", "DMMC", "SV Parts", "MALB"];

export type BlocoInicial = {
  nome: string;
  telefone: string;
  email: string;
  unidade: string;
  empresa: string;
  centro_custo_codigo: string;
  centro_custo_descricao: string;
  /** Rateio entre centros de custo (não se aplica a Contratos). */
  tem_rateio: boolean;
};

export type RateioControle = { arquivo: PickedFile | null; onArquivo: (f: PickedFile | null) => void };

export const BLOCO_INICIAL_VAZIO: BlocoInicial = {
  nome: "",
  telefone: "",
  email: "",
  unidade: "",
  empresa: "",
  centro_custo_codigo: "",
  centro_custo_descricao: "",
  tem_rateio: false,
};

export function BlocoInicialPadrao({
  value,
  onChange,
  errors,
  rateio,
}: {
  rateio?: RateioControle;
  value: BlocoInicial;
  onChange: (next: BlocoInicial) => void;
  errors?: Partial<Record<keyof BlocoInicial, string>>;
}) {
  const set = <K extends keyof BlocoInicial>(k: K, v: BlocoInicial[K]) =>
    onChange({ ...value, [k]: v });

  const combinacaoInvalida = Boolean(value.empresa && value.unidade && !isCombinacaoEmpresaUnidadeValida(value.empresa, value.unidade));
  const erroUnidade = errors?.unidade ?? (combinacaoInvalida ? MSG_EMPRESA_CIDADE_INCOMPATIVEL : undefined);
  const erroEmpresa = errors?.empresa ?? (combinacaoInvalida ? MSG_EMPRESA_CIDADE_INCOMPATIVEL : undefined);
  const inputErroCls = `${inputCls.replace("border-input", "border-destructive ring-1 ring-destructive/50")} focus:border-destructive focus:ring-destructive/40`;

  const setEmpresaOuUnidade = (k: "unidade" | "empresa", v: string) => {
    const next = { ...value, [k]: v };
    onChange(next);
    if (next.empresa && next.unidade && !isCombinacaoEmpresaUnidadeValida(next.empresa, next.unidade)) {
      toast.error(MSG_EMPRESA_CIDADE_INCOMPATIVEL);
    }
  };

  return (
    <div className="rounded-xl border bg-muted/30 p-4 md:p-5">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
        Identificação do solicitante
      </h3>
      <div className="grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
        <Field label="Nome completo" required error={errors?.nome}>
          <input
            className={inputCls}
            value={value.nome}
            onChange={(e) => set("nome", e.target.value)}
          />
        </Field>
        <Field label="Telefone" required error={errors?.telefone}>
          <input
            className={inputCls}
            placeholder="(11) 99999-9999"
            value={value.telefone}
            onChange={(e) => set("telefone", maskPhone(e.target.value))}
          />
        </Field>
        <Field label="E-mail" required error={errors?.email}>
          <input
            type="email"
            className={inputCls}
            value={value.email}
            onChange={(e) => set("email", e.target.value)}
          />
        </Field>
        <Field label="Unidade" required {...(erroUnidade ? { error: erroUnidade } : {})}>
          <select
            className={erroUnidade ? inputErroCls : inputCls}
            aria-invalid={Boolean(erroUnidade)}
            value={value.unidade}
            onChange={(e) => setEmpresaOuUnidade("unidade", e.target.value)}
          >
            <option value="">Selecione...</option>
            {UNIDADES.map((u) => (
              <option key={u}>{u}</option>
            ))}
          </select>
        </Field>
        <Field label="Empresa" required {...(erroEmpresa ? { error: erroEmpresa } : {})}>
          <select
            className={erroEmpresa ? inputErroCls : inputCls}
            aria-invalid={Boolean(erroEmpresa)}
            value={value.empresa}
            onChange={(e) => setEmpresaOuUnidade("empresa", e.target.value)}
          >
            <option value="">Selecione...</option>
            {EMPRESAS.map((e) => (
              <option key={e}>{e}</option>
            ))}
          </select>
        </Field>
        <CentroCustoPicker
          codigo={value.centro_custo_codigo}
          descricao={value.centro_custo_descricao}
          {...(!(rateio && value.tem_rateio) && errors?.centro_custo_codigo ? { error: errors.centro_custo_codigo } : {})}
          disabled={!!rateio && value.tem_rateio}
          onChange={(centro) => onChange({ ...value, ...centro })}
        />
      </div>
      {rateio && (
        <div className="mt-4 space-y-3">
          <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
            <input
              type="checkbox"
              className="h-4 w-4"
              checked={value.tem_rateio}
              onChange={(e) => {
                const on = e.target.checked;
                onChange({ ...value, tem_rateio: on, ...(on ? { centro_custo_codigo: "", centro_custo_descricao: "" } : {}) });
                if (!on) rateio.onArquivo(null);
              }}
            />
            Esta despesa possui rateio entre centros de custo?
          </label>
          {value.tem_rateio && (
            <Field label="Anexar Planilha / Documento de Rateio" required {...(errors?.tem_rateio ? { error: errors.tem_rateio } : {})}>
              <FileUpload
                files={rateio.arquivo ? [rateio.arquivo] : []}
                maxFiles={1}
                maxSizeMB={20}
                accept={RATEIO_ACCEPT}
                onChange={(fs) => {
                  const f = fs[0] ?? null;
                  if (f && !extensaoRateioValida(f.name)) {
                    toast.error("Formato não permitido. Envie Excel, Word, PDF ou imagem (JPG/PNG).");
                    return;
                  }
                  rateio.onArquivo(f);
                }}
              />
            </Field>
          )}
        </div>
      )}
    </div>
  );
}

export function validateBlocoInicial(
  v: BlocoInicial,
  rateio?: { arquivo: PickedFile | null },
): Partial<Record<keyof BlocoInicial, string>> {
  const er: Partial<Record<keyof BlocoInicial, string>> = {};
  if (!v.nome.trim()) er.nome = "Obrigatório";
  if (!v.telefone.trim()) er.telefone = "Obrigatório";
  if (!v.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email))
    er.email = "E-mail inválido";
  if (!v.unidade) er.unidade = "Selecione";
  if (!v.empresa) er.empresa = "Selecione";
  if (v.unidade && v.empresa && !isCombinacaoEmpresaUnidadeValida(v.empresa, v.unidade)) {
    er.unidade = MSG_EMPRESA_CIDADE_INCOMPATIVEL;
    er.empresa = MSG_EMPRESA_CIDADE_INCOMPATIVEL;
  }
  if (rateio && v.tem_rateio) {
    if (!rateio.arquivo) er.tem_rateio = "Anexe o documento de rateio";
    else if (!extensaoRateioValida(rateio.arquivo.name)) er.tem_rateio = "Formato não permitido";
  } else if (!isCentroCustoValido(v.centro_custo_codigo, v.centro_custo_descricao))
    er.centro_custo_codigo = "Selecione um Centro de Custo válido";
  return er;
}

import { CENTROS_DE_CUSTO, centroCustoKey } from "@/lib/centros-de-custo";
import { Field } from "./FormShell";
import { SearchableSelect } from "./SearchableSelect";

const options = CENTROS_DE_CUSTO.map((c) => ({ value: centroCustoKey(c), label: centroCustoKey(c) }));

export function CentroCustoPicker({ codigo, descricao, onChange, error, disabled }: {
  disabled?: boolean;
  codigo: string;
  descricao: string;
  onChange: (centro: { centro_custo_codigo: string; centro_custo_descricao: string }) => void;
  error?: string;
}) {
  return (
    <Field label="Centro de Custo" required={!disabled} error={error}>
      <SearchableSelect
        ariaLabel="Centro de Custo"
        options={options}
        value={codigo && descricao ? centroCustoKey({ codigo, descricao }) : ""}
        invalid={!!error}
        disabled={!!disabled}
        placeholder={disabled ? "Rateio anexado — Centro de Custo dispensado" : "Buscar por código ou descrição..."}
        onChange={(key) => {
          const centro = CENTROS_DE_CUSTO.find((c) => centroCustoKey(c) === key);
          if (centro) onChange({ centro_custo_codigo: centro.codigo, centro_custo_descricao: centro.descricao });
        }}
      />
    </Field>
  );
}
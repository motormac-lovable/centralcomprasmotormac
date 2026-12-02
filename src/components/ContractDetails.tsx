import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { copyBrowserText } from "@/lib/browser-compat";
import { dadosContrato } from "@/lib/contratos";

export function ContractDetails({ data }: { data: unknown }) {
  return <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 text-sm min-w-0">
    {dadosContrato(data).map(([label, value]) => <div key={label} className={label === "Objeto do contrato" ? "sm:col-span-2 min-w-0" : "min-w-0"}>
      <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd className="mt-1 whitespace-pre-wrap break-words">
        {label === "E-mail do solicitante" && value !== "Não informado" ? <a className="text-primary underline break-all" href={`mailto:${value}`}>{value}</a>
        : label === "Telefone / ramal" && value !== "Não informado" ? <span className="inline-flex items-center gap-2 flex-wrap"><a className="text-primary underline" href={`tel:${value.replace(/[^\d+]/g, "")}`}>{value}</a><Button size="icon" variant="ghost" title="Copiar telefone" aria-label="Copiar telefone" onClick={async () => { try { await copyBrowserText(value); toast.success("Telefone copiado."); } catch { toast.error("Não foi possível copiar o telefone."); } }}><Copy className="h-3.5 w-3.5" /></Button></span>
        : label.startsWith("Data de") && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value.split("-").reverse().join("/") : value}
      </dd>
    </div>)}
  </dl>;
}
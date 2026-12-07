import { Building2, Copy, FileText, Mail, Phone, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { copyBrowserText } from "@/lib/browser-compat";
import { centroCustoLabel } from "@/lib/centros-de-custo";
import { camposContratoVisiveis, GRUPOS_CONTRATO, rotuloCampo, valorCampo } from "@/lib/card-fields";

function DetailField({ label, value, children, full = false }: { label: string; value: string; children?: React.ReactNode; full?: boolean }) {
  return (
    <div className={full ? "min-w-0 sm:col-span-2" : "min-w-0"}>
      <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words whitespace-pre-wrap font-medium">{children ?? value}</dd>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h4 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{children}</h4>;
}

export function ContractDataSections({ data }: { data: unknown }) {
  const rawData = (data ?? {}) as Record<string, unknown>;
  const entries = camposContratoVisiveis(rawData);
  const groupedKeys = new Set(GRUPOS_CONTRATO.flatMap((group) => group.chaves));
  const otherEntries = entries.filter(([key]) => !groupedKeys.has(key));

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {GRUPOS_CONTRATO.map((group) => {
        const fields = group.chaves.filter((key) => key in rawData);
        if (fields.length === 0) return null;
        return (
          <section key={group.titulo} className={`rounded-xl border bg-muted/30 p-4 ${group.titulo === "Contrato" ? "md:col-span-2" : ""}`}>
            <SectionTitle>{group.titulo}</SectionTitle>
            <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
              {fields.map((key) => (
                <DetailField key={key} label={rotuloCampo(key)} value={valorCampo(rawData[key])} full={key === "objeto"} />
              ))}
            </dl>
          </section>
        );
      })}
      {otherEntries.length > 0 && (
        <section className="rounded-xl border bg-muted/30 p-4 md:col-span-2">
          <SectionTitle>Outras informações</SectionTitle>
          <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
            {otherEntries.map(([key, value]) => <DetailField key={key} label={rotuloCampo(key)} value={valorCampo(value)} />)}
          </dl>
        </section>
      )}
    </div>
  );
}

export function ContractDetails({ data, createdAt, statusChangedAt }: { data: unknown; createdAt?: string; statusChangedAt?: string }) {
  const rawData = (data ?? {}) as Record<string, unknown>;
  const name = String(rawData.nome ?? "Não informado");
  const email = String(rawData.email ?? "Não informado");
  const phone = String(rawData.telefone ?? "Não informado");

  return (
    <div className="space-y-3">
      <section className="rounded-xl border bg-muted/30 p-4">
        <SectionTitle>Solicitante e contato</SectionTitle>
        <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <DetailField label="Solicitante" value={name}>
            <span className="inline-flex items-center gap-2"><UserRound className="h-4 w-4 shrink-0 text-muted-foreground" />{name}</span>
          </DetailField>
          <DetailField label="E-mail do solicitante" value={email}>
            {email === "Não informado" ? email : <a className="inline-flex items-center gap-2 break-all text-primary underline" href={`mailto:${email}`}><Mail className="h-4 w-4 shrink-0" />{email}</a>}
          </DetailField>
          <DetailField label="Telefone / ramal" value={phone}>
            {phone === "Não informado" ? phone : <span className="inline-flex flex-wrap items-center gap-2"><a className="inline-flex items-center gap-2 text-primary underline" href={`tel:${phone.replace(/[^\d+]/g, "")}`}><Phone className="h-4 w-4" />{phone}</a><Button size="icon" variant="ghost" title="Copiar telefone" aria-label="Copiar telefone" onClick={async () => { try { await copyBrowserText(phone); toast.success("Telefone copiado."); } catch { toast.error("Não foi possível copiar o telefone."); } }}><Copy className="h-3.5 w-3.5" /></Button></span>}
          </DetailField>
          <DetailField label="Empresa" value={String(rawData.empresa ?? "Não informado")}>
            <span className="inline-flex items-center gap-2"><Building2 className="h-4 w-4 shrink-0 text-muted-foreground" />{String(rawData.empresa ?? "Não informado")}</span>
          </DetailField>
          <DetailField label="Unidade" value={String(rawData.unidade ?? "Não informado")} />
          <DetailField label="Centro de Custo" value={centroCustoLabel(rawData)} />
          {createdAt && <DetailField label="Aberto em" value={new Date(createdAt).toLocaleString("pt-BR")} />}
          {statusChangedAt && <DetailField label="Aguardando desde" value={new Date(statusChangedAt).toLocaleString("pt-BR")} />}
        </dl>
      </section>
      <ContractDataSections data={rawData} />
      <p className="flex items-center gap-2 px-1 text-xs text-muted-foreground"><FileText className="h-3.5 w-3.5" />Documentos e anexos enviados pelo solicitante estão disponíveis abaixo.</p>
    </div>
  );
}

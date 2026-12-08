import { useFormulariosInativos, LINK_INTERNO } from "@/lib/request-host";
import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";

export function FormShell({
  title,
  description,
  accent,
  children,
}: {
  title: string;
  description: string;
  accent: string;
  children: ReactNode;
}) {
  const inativo = useFormulariosInativos();
  if (inativo) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="text-2xl font-semibold">Formulário inativo neste endereço</h1>
        <p className="mt-3 text-muted-foreground">
          Para abrir solicitações, acesse o link interno{" "}
          <a href={LINK_INTERNO} className="font-medium text-primary underline">{LINK_INTERNO}</a>
        </p>
        <Link to="/" className="mt-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />
          Voltar ao Hub
        </Link>
      </div>
    );
  }
  return (
    <div className="w-full max-w-none md:mx-auto md:max-w-7xl px-3 sm:px-4 md:px-6 lg:px-8 py-4 md:py-8 overflow-x-hidden md:[zoom:85%]">
      <Link
        to="/"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4 md:mb-6 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar ao Hub
      </Link>
      <div className="rounded-2xl border bg-card shadow-sm overflow-hidden">
        <div
          className="h-2"
          style={{ background: `linear-gradient(90deg, ${accent}, var(--primary-glow))` }}
        />
        <div className="p-3 sm:p-4 md:p-8 border-b">
          <h1 className="text-lg sm:text-xl md:text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="text-sm text-muted-foreground mt-1">{description}</p>
        </div>
        <div className="p-3 sm:p-4 md:p-8 min-w-0">{children}</div>
      </div>
    </div>
  );
}

export function Field({
  label,
  required,
  hint,
  error,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-sm font-medium flex items-center gap-1">
        {label}
        {required && <span className="text-primary">*</span>}
      </label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && <p className="text-xs text-destructive font-medium">{error}</p>}
    </div>
  );
}

export const inputCls =
  "w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs transition focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-ring placeholder:text-muted-foreground";

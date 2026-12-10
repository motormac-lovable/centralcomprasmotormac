import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, XCircle, ShieldAlert, Filter, Crown, Package, FileText, Truck, ClipboardList, Paperclip, Download, Eye, AlertTriangle, Search, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import type { Database } from "@/integrations/supabase/types";
import { KIND_LABEL, type Supplier, type Attachment } from "@/lib/cards";
import { translateError } from "@/lib/error-messages";
import { DATA_DE_CORTE_PRODUCAO_ISO } from "@/lib/cutoff";
import { notifyRequestRejected } from "@/lib/email-notifications.functions";
import { aprovarCotacao } from "@/lib/approval.functions";
import { contratoDiretoria, DIRETORIA_EMAIL, podeDecidirContrato } from "@/lib/contratos";
import { executarAcaoContrato } from "@/lib/contratos.functions";
import { ContractDetails } from "@/components/ContractDetails";
import { Button } from "@/components/ui/button";
import { lotInfo, splitParent } from "@/lib/quotation-lots";
import { LotSupplierPrices } from "@/components/LotSupplierPrices";
import { aprovarLoteCotacao } from "@/lib/quotation-lots.functions";

type Card = Database["public"]["Tables"]["kanban_cards"]["Row"];
type Kind = Database["public"]["Enums"]["card_kind"];

const KIND_ICON: Record<Kind, typeof Package> = {
  compras: Package,
  contratos: FileText,
  frete: Truck,
  materiais: ClipboardList,
};

export const Route = createFileRoute("/_authenticated/aprovacoes")({
  head: () => ({ meta: [
    { title: "Aprovação de Cotações — Central de Compras Motormac" },
    { name: "description", content: "Decisões de cotações dentro das alçadas da Central de Compras Motormac." },
    { property: "og:title", content: "Aprovação de Cotações — Central de Compras Motormac" },
    { property: "og:description", content: "Acompanhamento e aprovação de cotações da Central de Compras Motormac." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: AprovacoesPage,
});

const TETO_OWNER_EXCLUSIVO = 200_000;
// Alçada nativa do Administrador (todos os departamentos) — regra cumulativa.
const TETO_ADMIN_NATIVO = 5_000;

function parseValor(v: unknown): number {
  if (typeof v === "number") return v;
  if (typeof v !== "string") return 0;
  const cleaned = v.replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}(?:[,.]|$))/g, "").replace(",", ".");
  const n = Number(cleaned);
  return isFinite(n) ? n : 0;
}

function suppliersOf(card: Card): Supplier[] {
  return (card.suppliers as unknown as Supplier[] | null) ?? [];
}

function chosenSupplier(card: Card): Supplier | null {
  return suppliersOf(card).find((s) => s.chosen) ?? null;
}

function valorReferenciaAlcada(card: Card): number {
  const ch = chosenSupplier(card);
  if (ch) return parseValor(ch.valor);
  const valores = suppliersOf(card).map((s) => parseValor(s.valor)).filter((n) => n > 0);
  return valores.length ? Math.min(...valores) : 0;
}

function departamentoOf(card: Card): string | null {
  const data = (card.data as Record<string, unknown>) ?? {};
  const d = data.departamento;
  return typeof d === "string" && d.trim() ? d.trim() : null;
}

function attachmentsOf(card: Card): Attachment[] {
  return (card.attachments as unknown as Attachment[] | null) ?? [];
}

function AprovacoesPage() {
  const { isApprover, isOwner, isAdmin, isAuditor, approverDepartments, approverCeiling, fullName, user } = useAuth();
  const [cards, setCards] = useState<Card[]>([]);
  const [loading, setLoading] = useState(true);
  const [rejecting, setRejecting] = useState<Card | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const notifyRejected = useServerFn(notifyRequestRejected);
  const approveQuotation = useServerFn(aprovarCotacao);
  const approveLot = useServerFn(aprovarLoteCotacao);
  const contractAction = useServerFn(executarAcaoContrato);
  const isDirector = user?.email?.toLowerCase() === DIRETORIA_EMAIL;

  const reload = async () => {
    setLoading(true);
    // Para recuperar ou visualizar as solicitações DEMO anteriores aos testes reais, altere ou comente este filtro de data.
    const { data, error } = await supabase
      .from("kanban_cards")
      .select("*")
      .eq("status", "aguardando_aprovacao")
      .gte("created_at", DATA_DE_CORTE_PRODUCAO_ISO)
      .order("status_changed_at", { ascending: true });
    if (error) toast.error(translateError(error, "Não foi possível carregar as aprovações."));
    setCards((data ?? []) as Card[]);
    setLoading(false);
  };

  useEffect(() => { reload(); }, []);

  const visibleCards = useMemo(() => {
    return cards.filter((c) => {
      if (splitParent(c.data)) return false;
      if (contratoDiretoria(c)) return isDirector || isOwner || isAdmin || isAuditor;
      // Auditor: transparência total — vê todos os cards em aguardando aprovação.
      if (isAuditor) return true;
      // Administrador: visualiza tudo o que está pendente de aprovação.
      if (isAdmin) return true;
      const valor = valorReferenciaAlcada(c);
      const dept = departamentoOf(c);
      const isFallback = Boolean(((c.data as Record<string, unknown>) ?? {}).aprovacao_fallback_global);
      if (valor > TETO_OWNER_EXCLUSIVO) return isOwner;
      if (isOwner) return true;
      // Administradores só veem cards que caíram no fallback global.
      if (isAdmin && isFallback) return true;
      // Aprovador vê todas as pendências dos seus departamentos; acima da alçada fica em modo leitura.
      if (isApprover) return !!dept && approverDepartments.includes(dept);
      return false;
    });
  }, [cards, isApprover, isOwner, isAdmin, isAuditor, isDirector, approverDepartments, approverCeiling]);

  // Pode aprovar/rejeitar este card? (espelha as regras do banco)
  const canActOn = (c: Card): boolean => {
    if (contratoDiretoria(c)) return podeDecidirContrato(c, { isDirector, isOwner });
    if (isOwner) return true;
    const valor = valorReferenciaAlcada(c);
    const dept = departamentoOf(c);
    // Administrador (não Proprietário): teto absoluto de R$ 5.000,00 para todos os fins.
    if (isAdmin) return valor <= TETO_ADMIN_NATIVO;
    if (isApprover && dept && approverDepartments.includes(dept) && valor <= TETO_OWNER_EXCLUSIVO) {
      return valor === 0 || valor <= approverCeiling;
    }
    return false;
  };

  const acimaDaAlcada = (c: Card): boolean => {
    if (isOwner || contratoDiretoria(c)) return false;
    const valor = valorReferenciaAlcada(c);
    if (isAdmin) return valor > TETO_ADMIN_NATIVO;
    return isApprover && valor > 0 && valor > approverCeiling;
  };

  const normalizar = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const termos = normalizar(busca).split(/\s+/).filter(Boolean);
  const filteredCards = termos.length === 0 ? visibleCards : visibleCards.filter((c) => {
    const alvo = normalizar(JSON.stringify(c));
    return termos.every((t) => alvo.includes(t));
  });

  if (!isApprover && !isOwner && !isAdmin && !isAuditor && !isDirector) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-16 text-center">
        <ShieldAlert className="h-10 w-10 mx-auto text-muted-foreground" />
        <h1 className="mt-4 text-2xl font-semibold">Acesso restrito a Aprovadores</h1>
      </div>
    );
  }


  const approve = async (card: Card, selectedSupplierId: string, justificativa: string) => {
    setBusyId(card.id);
    try {
      if (contratoDiretoria(card)) {
        const result = await contractAction({ data: { cardId: card.id, action: "aprovar" } });
        toast.success(isDirector ? "Contrato aprovado pela Diretoria — enviado para Pedidos Gerados." : "Contrato aprovado pelo Desenvolvedor — enviado para Pedidos Gerados.");
        if (result.aviso) toast.warning(result.aviso);
        await reload();
        return;
      }
      const result = lotInfo(card.data)
        ? await approveLot({ data: { childId: card.id, supplierId: selectedSupplierId, justificativa } })
        : await approveQuotation({ data: { cardId: card.id, supplierId: selectedSupplierId, justificativa } });
      toast.success("Cotação aprovada — enviada para Pedidos Gerados.");
      if (result.aviso) toast.warning(result.aviso);
      if (result.pedido?.email_status === "falha") toast.warning("Pedido gerado, mas o envio ao fornecedor falhou. Você pode reenviar pelo Kanban.");
      if (result.pedido?.email_status === "sem_filial") toast.warning("Não foi possível emitir o pedido: empresa/unidade sem cadastro fiscal.");
      if (result.pedido?.email_status === "sem_email") toast.info("Pedido gerado sem envio por ausência de e-mail do fornecedor.");
      await reload();
    } catch (error) {
      toast.error(translateError(error, "Não foi possível aprovar a cotação."));
    } finally {
      setBusyId(null);
    }
  };

  const confirmReject = async (motivo: string) => {
    if (!rejecting) return;
    if (contratoDiretoria(rejecting)) {
      setBusyId(rejecting.id);
      try {
        const result = await contractAction({ data: { cardId: rejecting.id, action: "rejeitar", motivo } });
        toast.success(isDirector ? "Contrato rejeitado pela Diretoria — devolvido ao solicitante." : "Contrato rejeitado pelo Desenvolvedor — devolvido ao solicitante.");
        if (result.aviso) toast.warning(result.aviso);
        setRejecting(null);
        await reload();
      } catch (error) { toast.error(translateError(error, "Não foi possível rejeitar o contrato.")); }
      finally { setBusyId(null); }
      return;
    }
    const rejectedId = rejecting.id;
    setBusyId(rejecting.id);
    const { error } = lotInfo(rejecting.data) ? await supabase.rpc("decide_quotation_lot", {
      _child_id: rejecting.id, _action: "rejeitar", _supplier_id: "", _justificativa: motivo,
    }) : await (supabase as any).rpc("reject_kanban_card", {
      _card_id: rejecting.id,
      _motivo: motivo,
    });
    setBusyId(null);
    setRejecting(null);
    if (error) return toast.error(translateError(error, "Não foi possível rejeitar a cotação."));
    toast.success("Cotação rejeitada — registrada com justificativa.");
    // Notificação por e-mail (fire-and-forget) para solicitante + aprovadores do departamento.
    setTimeout(() => {
      notifyRejected({ data: { cardId: rejectedId } })
        .then((r) => {
          if (r?.ok && r.sent > 0) {
            toast.success(`📧 Notificação de rejeição enviada para ${r.sent} destinatário(s).`);
          }
        })
        .catch((e) => console.error("[email] Falha ao notificar rejeição:", e));
    }, 400);
    reload();
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8">
      <div className="mb-6">
        <h1 className="text-3xl font-semibold tracking-tight flex items-center gap-2">
          <CheckCircle2 className="h-7 w-7 text-emerald-600" />
          Painel de Cotações para Aprovação
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Aprovação 100% nativa — sem e-mails. Selecione o fornecedor vencedor diretamente no mapa comparativo.
        </p>
      </div>

      {isApprover && !isOwner && (
        <div className="mb-6 rounded-xl border bg-card p-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <div className="flex items-center gap-2"><Filter className="h-4 w-4 text-cyan-600" /><strong>Teto de alçada:</strong> {approverCeiling.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</div>
          <div className="flex items-center gap-2">
            <strong>Departamentos:</strong>
            <div className="flex flex-wrap gap-1">
              {approverDepartments.length === 0 && <span className="text-xs text-red-600">Nenhum vinculado.</span>}
              {approverDepartments.slice(0, 6).map((d) => (
                <span key={d} className="text-[11px] bg-cyan-100 text-cyan-800 px-2 py-0.5 rounded-full">{d}</span>
              ))}
              {approverDepartments.length > 6 && (<span className="text-[11px] text-muted-foreground">+{approverDepartments.length - 6}</span>)}
            </div>
          </div>
        </div>
      )}

      {isOwner && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm flex items-center gap-2">
          <Crown className="h-4 w-4 text-amber-700" />
          <span>Visão de Proprietário: visualiza inclusive cotações acima de R$ 200.000,00.</span>
        </div>
      )}

      {isAdmin && !isOwner && (
        <div className="mb-6 rounded-xl border bg-card p-4 text-sm flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-primary" />
          <span>Visão de Administrador: visualiza todas as solicitações pendentes. Alçada nativa de até R$ 5.000,00 em todos os departamentos; acima disso, somente leitura.</span>
        </div>
      )}

      {isAuditor && (
        <div className="mb-6 rounded-xl border border-slate-300 bg-slate-50 p-4 text-sm flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-slate-700" />
          <span>Modo Auditor — leitura completa das cotações. Aprovação e rejeição estão desabilitadas.</span>
        </div>
      )}

      {!loading && visibleCards.length > 0 && (
        <div className="mb-4 flex flex-col gap-1">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por material, código, nº da solicitação, fornecedor, solicitante, departamento…"
              className="w-full rounded-lg border bg-background py-2.5 pl-9 pr-9 text-sm"
            />
            {busca && (
              <button type="button" onClick={() => setBusca("")} aria-label="Limpar busca" className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <span className="text-xs text-muted-foreground">Exibindo {filteredCards.length} de {visibleCards.length} cotações pendentes</span>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-muted-foreground">Carregando cotações…</p>
      ) : visibleCards.length === 0 ? (
        <div className="rounded-2xl border border-dashed bg-muted/40 p-12 text-center">
          <p className="text-sm text-muted-foreground">Nenhuma cotação aguardando sua aprovação no momento.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredCards.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma cotação encontrada para a busca.</p>}
          {filteredCards.map((card) => (
            <ApprovalCard
              key={card.id}
              card={card}
              busy={busyId === card.id}
              readOnly={contratoDiretoria(card) ? !canActOn(card) : isAuditor || !canActOn(card)}
              readOnlyLabel={contratoDiretoria(card) ? "Decisão exclusiva da Diretoria ou do Desenvolvedor, somente nos tipos autorizados." : isAuditor ? "Auditor · modo leitura — aprovação e rejeição indisponíveis." : acimaDaAlcada(card) ? "Essa compra ultrapassa a sua alçada de aprovação. Procure um aprovador com alçada que atenda este departamento." : "Fora da sua alçada · modo leitura — aprovação e rejeição indisponíveis."}
              onApprove={(sid, just) => approve(card, sid, just)}
              onReject={() => setRejecting(card)}
            />
          ))}
        </div>
      )}

      {rejecting && (
        <RejectModal card={rejecting} busy={busyId === rejecting.id} onCancel={() => setRejecting(null)} onConfirm={confirmReject} />
      )}
    </div>
  );
}

function ApprovalCard({ card, busy, readOnly = false, readOnlyLabel, onApprove, onReject }: { card: Card; busy: boolean; readOnly?: boolean; readOnlyLabel?: string; onApprove: (supplierId: string, justificativa: string) => void; onReject: () => void }) {
  const Icon = KIND_ICON[card.kind];
  const dept = departamentoOf(card);
  const suppliers = suppliersOf(card);
  const data = (card.data as Record<string, unknown>) ?? {};
  const attachments = attachmentsOf(card);
  const directContract = contratoDiretoria(card);
  const isContract = card.kind === "contratos";

  const compradorJust = useMemo(() => {
    const comp = (data.compliance as Record<string, unknown> | undefined) ?? {};
    const j = comp.justificativa_fornecedor_unico_comprador as { texto?: unknown; autor?: unknown; registrado_em?: unknown } | string | undefined;
    const texto = typeof j === "string" ? j : typeof j?.texto === "string" ? j.texto : "";
    if (!texto.trim()) return null;
    const obj = typeof j === "object" && j ? j : {};
    let em = "";
    if (typeof obj.registrado_em === "string") {
      const d = new Date(obj.registrado_em);
      if (!isNaN(d.getTime())) {
        const tz = { timeZone: "America/Sao_Paulo" } as const;
        em = `${d.toLocaleDateString("pt-BR", tz)} às ${d.toLocaleTimeString("pt-BR", { ...tz, hour: "2-digit", minute: "2-digit" })}`;
      }
    }
    return { texto: texto.trim(), autor: typeof obj.autor === "string" ? obj.autor : "", em };
  }, [data]);

  const initialChosenId = suppliers.find((s) => s.chosen)?.id ?? "";
  const [selectedId, setSelectedId] = useState<string>(initialChosenId);
  const [justificativa, setJustificativa] = useState<string>("");

  const cheapest = useMemo(() => {
    const withValor = suppliers.map((s) => ({ s, v: parseValor(s.valor) })).filter((x) => x.v > 0);
    if (!withValor.length) return null;
    return withValor.reduce((a, b) => (b.v < a.v ? b : a)).s;
  }, [suppliers]);

  const selectedSupplier = suppliers.find((s) => s.id === selectedId) ?? null;
  const isCheapest = selectedSupplier && cheapest && selectedSupplier.id === cheapest.id;
  const isSingleSupplier = suppliers.length <= 1;
  const needsCustoMaior = !!selectedSupplier && !isSingleSupplier && !isCheapest;
  const needsFornUnico = !!selectedSupplier && isSingleSupplier;
  const needsJustificativa = needsCustoMaior || needsFornUnico;
  const canApprove = !!selectedSupplier && (!needsJustificativa || justificativa.trim().length >= 5);

  return (
    <div className="rounded-2xl border bg-card shadow-sm overflow-hidden">
      <div className="p-5 border-b flex items-start gap-3">
        <div className="w-11 h-11 rounded-xl flex items-center justify-center bg-accent text-primary shrink-0">
          <Icon className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded">{lotInfo(card.data) ? card.title : `#${card.codigo_unico ?? "—"}`}</span>
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{KIND_LABEL[card.kind]}</span>
            {dept && <span className="text-[11px] bg-cyan-100 text-cyan-800 px-2 py-0.5 rounded-full">{dept}</span>}
          </div>
          <h3 className="text-lg font-semibold mt-1">{card.title}</h3>
          {lotInfo(data) && <p className="text-sm font-medium text-primary">Solicitação #{lotInfo(data)?.codigo_pai} — Lote {lotInfo(data)?.numero} ({lotInfo(data)?.indices.length} de {lotInfo(data)?.total_itens} itens)</p>}
          {card.summary && <p className="text-sm text-muted-foreground mt-0.5">{card.summary}</p>}
        </div>
        {!isContract && <div className="text-right shrink-0">
          <div className="text-xs text-muted-foreground">{selectedSupplier ? "Valor selecionado" : "Selecione um fornecedor"}</div>
          <div className={`text-xl font-bold ${selectedSupplier ? "text-emerald-700" : "text-amber-600"}`}>
            {selectedSupplier
              ? parseValor(selectedSupplier.valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
              : suppliers.length === 0 ? "Sem cotações" : "—"}
          </div>
        </div>}
      </div>

      {!isContract && <div className="p-5 grid md:grid-cols-2 gap-4 text-sm">
        <div className="space-y-1">
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">Solicitante</div>
          <div>{card.requester_name ?? "—"}</div>
          <div className="text-xs text-muted-foreground">{card.requester_email ?? "—"}</div>
          <div className="text-xs text-muted-foreground">{[card.unidade, card.empresa].filter(Boolean).join(" · ") || "—"}</div>
        </div>
        <div className="space-y-1">
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">Aberto em</div>
          <div className="text-xs">{new Date(card.created_at).toLocaleString("pt-BR")}</div>
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold mt-2">Aguardando desde</div>
          <div className="text-xs">{new Date(card.status_changed_at).toLocaleString("pt-BR")}</div>
        </div>
      </div>}

      {isContract && <section className="p-5"><div className="mb-4 text-xs font-semibold text-primary">{directContract ? "Aprovação da Diretoria" : "Dados completos do contrato"} · {String(data.tipo ?? "Contratos")}</div><ContractDetails data={{ ...data, nome: card.requester_name ?? data.nome, email: card.requester_email ?? data.email, unidade: card.unidade ?? data.unidade, empresa: card.empresa ?? data.empresa }} createdAt={card.created_at} statusChangedAt={card.status_changed_at} /></section>}

      {!directContract && suppliers.length > 0 && (
        <div className="px-5 pb-2">
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold mb-2">
            Mapa Comparativo de Fornecedores — selecione o vencedor
          </div>
          <div className="rounded-lg border overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-muted/40">
                <tr>
                  <th className="text-left p-2 w-12">Vencedor</th>
                  <th className="text-left p-2">Fornecedor</th>
                  <th className="text-left p-2">Valor</th>
                  <th className="text-left p-2">Prazo</th>
                  <th className="text-left p-2">Condição</th>
                </tr>
              </thead>
              <tbody>
                {suppliers.map((s) => {
                  const isMin = cheapest?.id === s.id;
                  const checked = selectedId === s.id;
                  return (
                    <tr key={s.id} className={`border-t ${readOnly ? "" : "cursor-pointer hover:bg-muted/30"} ${checked ? "bg-emerald-50 dark:bg-emerald-950/30 font-semibold" : ""}`}
                        onClick={() => { if (!readOnly) setSelectedId(s.id); }}>
                      <td className="p-2">
                        <input
                          type="radio"
                          name={`winner-${card.id}`}
                          checked={checked}
                          disabled={readOnly}
                          onChange={() => { if (!readOnly) setSelectedId(s.id); }}
                          className="h-4 w-4 accent-emerald-600 disabled:opacity-40"
                        />
                      </td>
                      <td className="p-2">
                        {s.fornecedor}
                        {isMin && <span className="ml-2 text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded">menor custo</span>}
                      </td>
                      <td className="p-2">{s.valor}</td>
                      <td className="p-2">{s.prazo}</td>
                      <td className="p-2">{s.condicao}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {compradorJust && (
            <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50/70 dark:bg-amber-950/20 p-3">
              <div className="text-xs font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-1">
                <ShieldAlert className="h-3.5 w-3.5" /> Justificativa do Comprador (Fornecedor Único)
              </div>
              <p className="mt-1 whitespace-pre-wrap text-sm text-foreground">{compradorJust.texto}</p>
              {(compradorJust.autor || compradorJust.em) && (
                <p className="mt-1 text-[11px] text-amber-800 dark:text-amber-300">
                  Registrado{compradorJust.autor ? ` por ${compradorJust.autor}` : ""}{compradorJust.em ? ` em ${compradorJust.em}` : ""}
                </p>
              )}
            </div>
          )}

          {needsJustificativa && (
            <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/20 p-3">
              <label className="text-xs font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-1">
                <AlertTriangle className="h-3.5 w-3.5" />
                {needsFornUnico
                  ? "Justificativa para aprovação com fornecedor único"
                  : "Justificativa para escolha de fornecedor com custo maior"}{" "}
                <span className="text-red-600">*</span>
              </label>
              <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-0.5">
                {needsFornUnico
                  ? `Há apenas 1 cotação no processo (${selectedSupplier?.fornecedor} — ${selectedSupplier?.valor}). Justifique a aprovação sem mapa comparativo.`
                  : `Você escolheu ${selectedSupplier?.fornecedor} (${selectedSupplier?.valor}) em vez do menor custo: ${cheapest?.fornecedor} (${cheapest?.valor}).`}
              </p>
              <textarea
                value={justificativa}
                onChange={(e) => setJustificativa(e.target.value)}
                rows={3}
                disabled={readOnly}
                placeholder={needsFornUnico
                  ? "Ex: fornecedor exclusivo / homologado / urgência operacional…"
                  : "Ex: prazo de entrega mais curto, qualidade homologada, condições de pagamento, etc."}
                className="mt-2 w-full rounded-md border bg-background px-3 py-2 text-sm disabled:opacity-60"
              />
            </div>
          )}
        </div>
      )}

      {(lotInfo(data) || suppliers.some(s=>Array.isArray((s as {itens_lote?:unknown}).itens_lote))) && <div className="px-5 py-3"><LotSupplierPrices data={data} suppliers={suppliers} attachments={attachments} readOnly onChange={async()=>{}}/></div>}

      {Array.isArray(data.itens) && (data.itens as unknown[]).length > 0 && (
        <div className="px-5 pb-4">
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold mb-2">
            Itens da solicitação ({(data.itens as unknown[]).length})
          </div>
          <div className="rounded-lg border max-h-40 overflow-y-auto">
            <table className="w-full text-xs">
              <tbody>
                {(data.itens as Array<Record<string, unknown>>).slice(0, 20).map((it, idx) => (
                  <tr key={idx} className="border-t">
                    <td className="p-2 font-mono text-[10px]">{String(it.codigo ?? "")}</td>
                    <td className="p-2">{String(it.material ?? it.descricao ?? "")}</td>
                    <td className="p-2 text-right">{String(it.quantidade ?? "")} {String(it.unidadeMedida ?? "")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(() => {
        const requesterFiles = Array.isArray(data.files)
          ? (data.files as Array<{ name?: string; path?: string; size?: number }>)
              .filter((f) => f && typeof f.path === "string")
              .map((f) => ({ name: String(f.name ?? f.path), path: String(f.path), size: f.size }))
          : [];
        return (
          <>
            <div className="px-5 pb-4">
              <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold mb-2 flex items-center gap-1">
                <Paperclip className="h-3.5 w-3.5" /> Anexos do Solicitante ({requesterFiles.length})
              </div>
              {requesterFiles.length === 0 ? (
                <div className="rounded-lg border border-dashed bg-muted/30 px-3 py-3 text-xs text-muted-foreground">
                  Nenhum arquivo enviado pelo solicitante.
                </div>
              ) : (
                <ul className="rounded-lg border divide-y">
                  {requesterFiles.map((a) => <AttachmentRow key={a.path} att={a} bucket="solicitacao-anexos" />)}
                </ul>
              )}
            </div>

            {(!directContract || attachments.length > 0) && <div className="px-5 pb-4">
              <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold mb-2 flex items-center gap-1">
                <Paperclip className="h-3.5 w-3.5" /> {directContract ? "Anexos do comprador" : "Anexos da Cotação"} ({attachments.length})
              </div>
              {attachments.length === 0 ? (
                <div className="rounded-lg border border-dashed bg-muted/30 px-3 py-3 text-xs text-muted-foreground">
                  Nenhum orçamento ou proposta anexada pelo comprador.
                </div>
              ) : (
                <ul className="rounded-lg border divide-y">
                  {attachments.map((a) => <AttachmentRow key={a.path} att={a} bucket="orcamentos" />)}
                </ul>
              )}
            </div>}
          </>
        );
      })()}


      {readOnly ? (
        <div className="px-5 py-4 border-t bg-muted/30 text-xs text-muted-foreground text-right italic">
          {readOnlyLabel ?? "Auditor · modo leitura — aprovação e rejeição indisponíveis."}
        </div>
      ) : directContract ? (
        <div className="px-5 py-4 border-t bg-muted/30 flex flex-wrap gap-2 justify-end">
          <Button variant="destructive" disabled={busy} onClick={onReject}><XCircle className="h-4 w-4" />Rejeitar contrato</Button>
          <Button disabled={busy} onClick={() => onApprove("", "")}><CheckCircle2 className="h-4 w-4" />Aprovar contrato</Button>
        </div>
      ) : (
        <div className="px-5 py-4 border-t bg-muted/30 flex flex-wrap gap-2 justify-end">
          <button onClick={onReject} disabled={busy} className="inline-flex items-center gap-2 rounded-md bg-red-600 hover:bg-red-700 text-white px-4 py-2 text-sm font-semibold disabled:opacity-60">
            <XCircle className="h-4 w-4" /> Rejeitar cotação
          </button>
          <button
            onClick={() => canApprove && onApprove(selectedId, justificativa.trim())}
            disabled={busy || !canApprove}
            title={
              !selectedSupplier ? "Selecione um fornecedor vencedor."
              : needsJustificativa && justificativa.trim().length < 5 ? "Informe a justificativa (mín. 5 caracteres)."
              : ""
            }
            className="inline-flex items-center gap-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-sm font-semibold disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <CheckCircle2 className="h-4 w-4" /> Aprovar cotação
          </button>
        </div>
      )}
    </div>
  );
}

function AttachmentRow({ att, bucket }: { att: { name: string; path: string; size?: number }; bucket: string }) {
  const [busy, setBusy] = useState(false);
  const open = async (download: boolean) => {
    setBusy(true);
    const { data, error } = await supabase.storage
      .from(bucket)
      .createSignedUrl(att.path, 120);
    setBusy(false);
    if (error || !data) return toast.error("Não foi possível obter o arquivo.");
    if (!download) {
      window.open(data.signedUrl, "_blank", "noopener");
      return;
    }
    try {
      const res = await fetch(data.signedUrl);
      if (!res.ok) throw new Error("download failed");
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = att.name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);
    } catch {
      window.open(data.signedUrl, "_blank", "noopener");
    }
  };
  const sizeKb = att.size ? `${Math.max(1, Math.round(att.size / 1024))} KB` : "";
  return (
    <li className="flex items-center gap-2 px-3 py-2 text-xs">
      <Paperclip className="h-3.5 w-3.5 text-muted-foreground" />
      <span className="flex-1 truncate">{att.name}</span>
      {sizeKb && <span className="text-muted-foreground">{sizeKb}</span>}
      <button onClick={() => open(false)} disabled={busy} className="inline-flex items-center gap-1 px-2 py-1 rounded border hover:bg-muted">
        <Eye className="h-3 w-3" /> Visualizar
      </button>
      <button onClick={() => open(true)} disabled={busy} className="inline-flex items-center gap-1 px-2 py-1 rounded border hover:bg-muted">
        <Download className="h-3 w-3" /> Baixar
      </button>
    </li>
  );
}


function RejectModal({ card, busy, onCancel, onConfirm }: { card: Card; busy: boolean; onCancel: () => void; onConfirm: (motivo: string) => void }) {
  const [motivo, setMotivo] = useState("");
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={onCancel}>
      <div className="bg-card rounded-2xl shadow-xl w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-semibold mb-1">Rejeitar cotação</h3>
        <p className="text-xs text-muted-foreground mb-4">
          Card <span className="font-mono">#{card.codigo_unico}</span> — informe a justificativa (será registrada no histórico).
        </p>
        <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={4} placeholder="Motivo da rejeição…" className="w-full rounded-md border bg-background px-3 py-2 text-sm" />
        <div className="mt-4 flex justify-end gap-2">
          <button onClick={onCancel} disabled={busy} className="rounded-md border px-4 py-2 text-sm">Cancelar</button>
          <button onClick={() => motivo.trim() && onConfirm(motivo.trim())} disabled={busy || !motivo.trim()} className="rounded-md bg-red-600 text-white px-4 py-2 text-sm font-semibold disabled:opacity-60 hover:bg-red-700">
            {busy ? "Registrando…" : "Confirmar rejeição"}
          </button>
        </div>
      </div>
    </div>
  );
}

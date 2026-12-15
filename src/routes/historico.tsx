import { inicioHistoricoSolicitante } from "@/lib/history-window";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { FileSignature, Package, Truck, Inbox, Trello, ClipboardList, Search, Paperclip, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { KIND_LABEL, STATUS_COLUMNS, type Status } from "@/lib/cards";
import type { Database } from "@/integrations/supabase/types";
import { DATA_DE_CORTE_PRODUCAO_ISO } from "@/lib/cutoff";
import { uploadRequesterFiles } from "@/lib/requester-files";
import { COMPLEMENTARY_MAX_FILES, COMPLEMENTARY_MAX_SIZE_MB, countExistingFiles } from "@/lib/complementary-upload";
import { InvoiceDocumentsSection } from "@/components/InvoiceDocumentsSection";
import { getFaturamento } from "@/lib/invoice-documents";
import { RequestsHistoryView } from "@/components/RequestsHistoryView";
import { RequestDetailsModal, type DetailCard } from "@/components/RequestDetailsModal";
import { lotInfo, splitParent, orderLotHistory } from "@/lib/quotation-lots";
import { RecebimentoButtons } from "@/components/RecebimentoCell";
import { compradorResponsavel, podeRegistrarRecebimento } from "@/lib/recebimento";
import { isCardSetorial, isSectoralSupportAccount } from "@/lib/sectoral";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/historico")({
  head: () => ({
    meta: [
      { title: "Histórico de Solicitações — Motormac" },
      { name: "description", content: "Acompanhe suas solicitações emitidas e o status atual no Kanban." },
      { property: "og:title", content: "Histórico de Solicitações — Motormac" },
      { property: "og:description", content: "Consulte o histórico, os detalhes e as mensagens das solicitações Motormac." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HistoryPage,
});

function HistoryPage() {
  const { isOwner, isAdmin, isBuyer } = useAuth();
  // Proprietário, Administrador e Comprador veem o mesmo Histórico de Solicitações.
  return isOwner || isAdmin || isBuyer ? <RequestsHistoryView history /> : <HistoricoPage />;
}

type Kind = Database["public"]["Enums"]["card_kind"];
type Card = Pick<
  Database["public"]["Tables"]["kanban_cards"]["Row"],
  "id" | "kind" | "title" | "summary" | "status" | "created_at" | "codigo_unico" | "numero_pedido_linx" | "requester_email" | "requester_id" | "assigned_to" | "data" | "buyer_name" | "status_changed_at" | "suppliers" | "attachments"
>;

function formatBR(iso: string | null | undefined) {
  if (!iso) return "-";
  const d = new Date(iso);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${yyyy} às ${hh}:${mi}`;
}

const iconFor: Record<Kind, typeof Package> = {
  compras: Package,
  contratos: FileSignature,
  frete: Truck,
  materiais: ClipboardList,
};

const colorFor: Record<Kind, string> = {
  compras: "var(--primary)",
  contratos: "oklch(0.55 0.18 250)",
  frete: "oklch(0.6 0.18 150)",
  materiais: "oklch(0.62 0.18 200)",
};

const STATUS_META: Record<Status, { label: string; tone: string }> = STATUS_COLUMNS.reduce(
  (acc, c) => {
    acc[c.id] = { label: c.label, tone: c.tone };
    return acc;
  },
  {} as Record<Status, { label: string; tone: string }>,
);

const UPLOAD_ALLOWED_STATUSES: Status[] = ["solicitacoes_abertas", "em_cotacao"];

function ComplementaryUploadButton({
  card,
  kind,
  disabled,
  existingCount,
  onUploaded,
}: {
  card: { id: string };
  kind: Database["public"]["Enums"]["card_kind"];
  disabled: boolean;
  existingCount: number;
  onUploaded: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const maxFiles = COMPLEMENTARY_MAX_FILES[kind] ?? 1;
  const maxSizeMB = COMPLEMENTARY_MAX_SIZE_MB[kind] ?? 10;
  const remaining = Math.max(0, maxFiles - existingCount);
  const noSlotsLeft = remaining <= 0;
  const effectivelyDisabled = disabled || noSlotsLeft;

  const handlePick = () => {
    if (effectivelyDisabled || busy) return;
    inputRef.current?.click();
  };

  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files ? Array.from(e.target.files) : [];
    if (inputRef.current) inputRef.current.value = "";
    if (list.length === 0) return;

    if (list.length > remaining) {
      toast.error(`Número de arquivos excedido. Limite total: ${maxFiles} (restam ${remaining}).`);
      return;
    }
    const tooBig = list.find((f) => f.size > maxSizeMB * 1024 * 1024);
    if (tooBig) {
      toast.error(`"${tooBig.name}" excede ${maxSizeMB}MB.`);
      return;
    }

    setBusy(true);
    try {
      const uploaded = await uploadRequesterFiles(
        kind,
        list.map((f) => ({ name: f.name, size: f.size, type: f.type, file: f })),
        "Complementar",
      );
      const now = new Date().toISOString();
      const results = await Promise.all(
        uploaded.map((u) =>
          supabase.rpc("append_requester_file", {
            _card_id: card.id,
            _file: {
              name: u.name,
              path: u.path,
              size: u.size,
              type: u.type,
              category: "Complementar",
              uploaded_at: now,
            } as never,
          }),
        ),
      );
      const failed = results.find((r) => r.error);
      if (failed?.error) throw failed.error;
      toast.success(
        uploaded.length === 1
          ? "Arquivo complementar anexado à solicitação."
          : `${uploaded.length} arquivos complementares anexados à solicitação.`,
      );
      onUploaded();
    } catch (err) {
      const msg = (err as Error).message || "Falha ao anexar arquivo";
      toast.error(msg.includes("Período de upload") ? "Período de upload expirado" : msg);
    } finally {
      setBusy(false);
    }
  };

  const tooltip = disabled
    ? "Período de upload expirado"
    : noSlotsLeft
    ? `Limite de ${maxFiles} anexos atingido`
    : `Anexar arquivos complementares (${remaining} restante${remaining === 1 ? "" : "s"} de ${maxFiles})`;

  return (
    <div className="relative group shrink-0">
      <button
        type="button"
        onClick={handlePick}
        aria-label={tooltip}
        title={tooltip}
        disabled={effectivelyDisabled || busy}
        className={
          "inline-flex items-center justify-center h-9 w-9 rounded-md border transition " +
          (effectivelyDisabled
            ? "bg-muted text-muted-foreground/60 border-dashed cursor-not-allowed"
            : "bg-card hover:bg-muted text-foreground border-input")
        }
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute right-0 -top-9 z-10 whitespace-nowrap rounded-md bg-foreground text-background text-[11px] font-medium px-2 py-1 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 group-active:opacity-100 transition"
      >
        {tooltip}
      </span>
      <input
        ref={inputRef}
        type="file"
        multiple
        className="hidden"
        onChange={handleChange}
      />
    </div>
  );
}

function HistoricoPage() {
  const { user, isBuyer, isOfficialBuyer, isSectoralBuyer, isApprover, isOwner, isAdmin, approverDepartments, fullName } = useAuth();
  const [items, setItems] = useState<Card[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [detail, setDetail] = useState<DetailCard | null>(null);

  const approverScope = isApprover && !isOwner && !isAdmin && !isBuyer;
  const ownerScope = isOwner;

  const reload = async () => {
    if (!user?.id) return;
    setLoading(true);
    // Para recuperar ou visualizar as solicitações DEMO anteriores aos testes reais, altere ou comente este filtro de data.
    let q = supabase
      .from("kanban_cards")
      .select("id, kind, title, summary, status, created_at, codigo_unico, numero_pedido_linx, requester_email, requester_id, assigned_to, data, buyer_name, status_changed_at, suppliers, attachments")
      .gte("created_at", DATA_DE_CORTE_PRODUCAO_ISO)
      .order("created_at", { ascending: false });

    if (ownerScope) {
      // Proprietário enxerga TODAS as solicitações emitidas no sistema em tempo real.
    } else if (approverScope && approverDepartments.length > 0) {
      // Aprovador enxerga todas as solicitações dos departamentos sob sua alçada
      // (em qualquer status), além das que ele mesmo criou (por ID ou e-mail).
      const deptList = approverDepartments.map((d) => `"${d.replace(/"/g, '\\"')}"`).join(",");
      const emailFilter = user.email ? `,requester_email.ilike.${user.email}` : "";
      q = q.or(`requester_id.eq.${user.id}${emailFilter},data->>departamento.in.(${deptList})`);
    } else {
      // Solicitante: filtra pelo ID de autenticação (fonte de verdade, idêntica
      // ao Kanban) e também casa por e-mail para cobrir cards antigos sem
      // requester_id — resolve o bug de sincronização mobile.
      const emailFilter = user.email ? `,requester_email.ilike.${user.email}` : "";
      q = q.or(`requester_id.eq.${user.id}${emailFilter}`)
        .gte("created_at", inicioHistoricoSolicitante(DATA_DE_CORTE_PRODUCAO_ISO));
    }

    const { data } = await q;
    setItems(orderLotHistory((data ?? []) as Card[]));
    setLoading(false);
  };

  useEffect(() => {
    reload();
    const ch = supabase
      .channel("historico-solicitacoes")
      .on("postgres_changes", { event: "*", schema: "public", table: "kanban_cards" }, () => reload())
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, user?.email, approverScope, ownerScope, approverDepartments.join("|")]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((it) => {
      const dept = ((it.data as any)?.departamento as string | undefined) ?? "";
      return (
        it.title?.toLowerCase().includes(q) ||
        it.summary?.toLowerCase().includes(q) ||
        it.codigo_unico?.toLowerCase().includes(q) ||
        it.numero_pedido_linx?.toLowerCase().includes(q) ||
        it.requester_email?.toLowerCase().includes(q) ||
        dept.toLowerCase().includes(q)
      );
    });
  }, [items, query]);

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-10">
      <div className="flex flex-wrap items-end justify-between mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Histórico de Solicitações</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {fullName ? `${fullName} · ` : ""}
            {ownerScope
              ? "Todas as solicitações emitidas no sistema — atualizado em tempo real."
              : approverScope
              ? `Solicitações dos departamentos sob sua alçada${approverDepartments.length ? ` (${approverDepartments.join(", ")})` : ""} — atualizado em tempo real.`
              : "Suas solicitações dos últimos 30 dias e o status atual no Kanban (atualizado em tempo real)."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isBuyer && (
            <Link
              to="/kanban"
              className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 transition"
            >
              <Trello className="h-4 w-4" />
              Abrir Kanban
            </Link>
          )}
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md border bg-card px-4 py-2 text-sm font-medium hover:bg-muted transition"
          >
            Nova solicitação
          </Link>
        </div>
      </div>

      <div className="mb-4 relative">
        <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por título, código, pedido, solicitante ou departamento…"
          className="w-full rounded-md border bg-card pl-9 pr-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/40"
        />
      </div>

      {loading ? (
        <div className="rounded-2xl border bg-card p-10 text-center text-sm text-muted-foreground">Carregando…</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed bg-card/50 p-12 text-center">
          <Inbox className="h-10 w-10 mx-auto text-muted-foreground" />
          <h2 className="mt-4 text-lg font-medium">
            {items.length === 0 ? "Nenhuma solicitação ainda" : "Nenhum resultado para a busca"}
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            {items.length === 0
              ? "Quando uma requisição for aberta, ela aparecerá aqui."
              : "Ajuste os termos de busca para ver mais resultados."}
          </p>
          {items.length === 0 && (
            <Link
              to="/"
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground mt-6 hover:bg-primary/90 transition"
            >
              Abrir primeira solicitação
            </Link>
          )}
        </div>
      ) : (
        <ul className="space-y-3">
          {filtered.map((it) => {
            const Icon = iconFor[it.kind];
            const color = colorFor[it.kind];
            const meta = STATUS_META[it.status];
            const dept = ((it.data as any)?.departamento as string | undefined) ?? "";
            return (
              <li
                key={it.id}
                className="flex items-start gap-4 rounded-xl border bg-card p-4 sm:p-5 shadow-sm hover:shadow-md transition"
              >
                <div
                  className="w-11 h-11 rounded-lg flex items-center justify-center shrink-0"
                  style={{ background: `color-mix(in oklab, ${color} 12%, transparent)`, color }}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
                    <span className="font-medium uppercase tracking-wider">{KIND_LABEL[it.kind]}</span>
                    <span>·</span>
                    <span>
                      {new Date(it.created_at).toLocaleString("pt-BR", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </span>
                    {it.codigo_unico && (
                      <>
                        <span>·</span>
                        <span className="font-mono">#{it.codigo_unico}</span>
                      </>
                    )}
                    {it.numero_pedido_linx && (
                      <>
                        <span>·</span>
                        <span className="font-mono text-emerald-700 font-semibold">Pedido #{it.numero_pedido_linx}</span>
                      </>
                    )}
                    {(approverScope || ownerScope) && dept && (
                      <>
                        <span>·</span>
                        <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium">
                          {dept}
                        </span>
                      </>
                    )}
                    {(approverScope || ownerScope) && it.requester_email && (
                      <>
                        <span>·</span>
                        <span className="truncate max-w-[220px]">{it.requester_email}</span>
                      </>
                    )}
                  </div>
                  <h3 className="font-medium mt-0.5 truncate">{it.title}</h3>
                  {it.summary && <p className="text-sm text-muted-foreground truncate">{it.summary}</p>}
                  {(lotInfo(it.data) || splitParent(it.data)) && <div className="flex flex-wrap items-center gap-3 mt-3"><Button variant="outline" size="sm" onClick={()=>setDetail(it)}>Visualizar detalhes</Button>{lotInfo(it.data) && <RecebimentoButtons card={it} canAct={podeRegistrarRecebimento({isOfficialBuyer,isSectoralBuyer,isSectoralSupport:isSectoralSupportAccount(user?.email),isSectoralCard:isCardSetorial(it.data),isResponsibleBuyer:compradorResponsavel({userId:user?.id,assignedTo:it.assigned_to,fullName,buyerName:it.buyer_name}),isRequester:it.requester_id===user?.id || !!user?.email && it.requester_email?.toLowerCase()===user.email.toLowerCase(),isOwner,isAdmin,isApprover,approverDepartments,centroCustoDescricao:(it.data as Record<string,unknown>)['centro_custo_descricao'] as string})} onUpdated={reload}/>}</div>}
                  <div className="mt-2 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-4 gap-y-1 text-xs">
                    <span className="flex items-baseline gap-1 text-muted-foreground min-w-0">
                      <span aria-hidden>👤</span>
                      <span className="font-medium text-foreground/80 shrink-0">Comprador:</span>
                      <span className={`truncate ${it.buyer_name ? "" : "italic text-muted-foreground"}`}>
                        {it.buyer_name || "Aguardando atribuição"}
                      </span>
                    </span>
                    <span className="flex items-baseline gap-1 text-muted-foreground min-w-0">
                      <span aria-hidden>📅</span>
                      <span className="font-medium text-foreground/80 shrink-0">Última movimentação:</span>
                      <span className="truncate">{formatBR(it.status_changed_at || it.created_at)}</span>
                    </span>
                  </div>
                  {it.status === "pedidos_gerados" && !splitParent(it.data) && (() => {
                    const fat = getFaturamento(it.data);
                    const has = (fat.notas_fiscais?.length ?? 0) > 0 || (fat.boletos?.length ?? 0) > 0 || !!(fat.xml && fat.xml.trim());
                    if (!has) return null;
                    return (
                      <div className="mt-3">
                        <InvoiceDocumentsSection card={{ id: it.id, data: it.data }} editable={false} />
                      </div>
                    );
                  })()}
                </div>
                <div className="hidden sm:flex flex-col items-end gap-2 shrink-0">
                  <span
                    className="inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold text-white"
                    style={{ background: meta?.tone ?? "var(--primary)" }}
                  >
                    {meta?.label ?? it.status}
                  </span>
                  {(() => {
                    const isOwnRow = !!(user?.email && it.requester_email && it.requester_email.toLowerCase() === user.email.toLowerCase());
                    if (!isOwnRow && !isOwner) return null;
                    if (it.kind !== "materiais" && it.kind !== "compras" && it.kind !== "frete") return null;
                    const canUpload = UPLOAD_ALLOWED_STATUSES.includes(it.status);
                    return (
                      <ComplementaryUploadButton
                        card={{ id: it.id }}
                        kind={it.kind}
                        disabled={!canUpload}
                        existingCount={countExistingFiles(it.data)}
                        onUploaded={reload}
                      />
                    );
                  })()}
                </div>
                <div className="sm:hidden flex items-center gap-2 shrink-0">
                  <span
                    className="inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold text-white"
                    style={{ background: meta?.tone ?? "var(--primary)" }}
                  >
                    {meta?.label ?? it.status}
                  </span>
                  {(() => {
                    const isOwnRow = !!(user?.email && it.requester_email && it.requester_email.toLowerCase() === user.email.toLowerCase());
                    if (!isOwnRow && !isOwner) return null;
                    if (it.kind !== "materiais" && it.kind !== "compras" && it.kind !== "frete") return null;
                    const canUpload = UPLOAD_ALLOWED_STATUSES.includes(it.status);
                    return (
                      <ComplementaryUploadButton
                        card={{ id: it.id }}
                        kind={it.kind}
                        disabled={!canUpload}
                        existingCount={countExistingFiles(it.data)}
                        onUploaded={reload}
                      />
                    );
                  })()}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {detail && <RequestDetailsModal card={detail} onClose={()=>setDetail(null)}/>}
    </div>
  );
}

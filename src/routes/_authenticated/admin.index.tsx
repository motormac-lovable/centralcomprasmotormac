import { createFileRoute, Link } from "@tanstack/react-router";
import { Fragment, useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Check, X, ShieldAlert, Mail, Crown, UserPlus, UserMinus, Pencil, Trash2, Ban, RotateCcw, BarChart3 } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { isOwnerEmail } from "@/lib/owner-emails";
import { isProtectedUserEmail, isEligibleForAdmin } from "@/lib/protected-users";
import { deleteUserCompletely, updateUserRole, setUserActiveState, updateUserEmail } from "@/lib/admin-users.functions";
import { approveBuyerApplication, rejectBuyerApplication, undoRejectBuyerApplication } from "@/lib/buyer-applications.functions";
import { notifyUserApproved } from "@/lib/email-notifications.functions";
import { DEPARTAMENTOS_APOLLO } from "@/lib/apollo-data";
import type { Database } from "@/integrations/supabase/types";
import { translateError } from "@/lib/error-messages";
import { EmailSettingsBlock } from "@/components/admin/EmailSettingsBlock";
import { MaterialBuyersPanel } from "@/components/admin/MaterialBuyersPanel";
import { SectoralMaterialsPanel } from "@/components/admin/SectoralMaterialsPanel";
import { perfilOperacional, restaurarUsuario, usuariosNaoExcluidos } from "@/lib/registered-users";

type App = Database["public"]["Tables"]["buyer_applications"]["Row"];
type RoleRow = { user_id: string; role: Database["public"]["Enums"]["app_role"] };
type ProfileRow = { id: string; full_name: string | null; email: string | null; cpf?: string | null; phone?: string | null; is_active?: boolean | null; is_deleted?: boolean | null };

export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => ({ meta: [
      { name: "description", content: "Gestão de cadastros e usuários da Central de Compras Motormac." },
      { property: "og:title", content: "Painel Admin — Motormac" },
      { property: "og:description", content: "Gestão de cadastros e usuários da Central de Compras Motormac." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Painel Admin — Motormac" }] }),
  component: AdminPage,
});

function AdminPage() {
  const { isAdmin, isOwner, isAuditor, isBuyer, isSectoralOnly, user } = useAuth();
  const [apps, setApps] = useState<App[]>([]);

  const reload = () => supabase.from("buyer_applications").select("*").order("created_at", { ascending: false })
    .then(({ data }) => setApps(data ?? []));

  useEffect(() => { if (isAdmin) reload(); }, [isAdmin]);

  // Comprador (sem Admin): acesso parcial — Gestão de Solicitantes com Inativar/Reativar.
  // Auditor (sem Admin): acesso parcial — Gestão de Solicitantes com EXCLUSÃO apenas.
  // Auditor tem prioridade: mesmo que também tenha o perfil Comprador, a visão de auditoria (somente leitura, todos os usuários) prevalece.
  const auditorOnly = !isAdmin && isAuditor;
  const buyerOnly = !isAdmin && isBuyer && !isAuditor && !isSectoralOnly;

  if (!isAdmin && !buyerOnly && !auditorOnly) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-16 text-center">
        <ShieldAlert className="h-10 w-10 mx-auto text-muted-foreground" />
        <h1 className="mt-4 text-2xl font-semibold">Acesso restrito</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Você não tem permissão para acessar esta área.
        </p>
      </div>
    );
  }

  if (buyerOnly) {
    return (
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">Gestão de Solicitantes</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Acesso parcial do Comprador: você pode inativar ou reativar o acesso dos Solicitantes. Aprovação de novos cadastros, definição de perfis, departamentos e tetos de alçada são exclusivos do Administrador/Proprietário.
            </p>
          </div>
          <RelatoriosLink />
        </div>
        <RegisteredUsers restrictedTo="solicitante" mode="buyer" />
        <MaterialBuyersPanel canManage={false} />
      </div>
    );
  }

  if (auditorOnly || (isAuditor && !isAdmin)) {
    return (
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">Gestão de Solicitantes</h1>
            <p className="text-sm text-muted-foreground mt-1">Acesso do auditor.</p>
          </div>
          <RelatoriosLink />
        </div>
        <RegisteredUsers mode="auditor" groupByCategory />
      </div>
    );
  }






  type AppRole = Database["public"]["Enums"]["app_role"];
  const roleLabel: Record<AppRole, string> = { owner: "Proprietário", admin: "Administrador", buyer: "Comprador", solicitante: "Solicitante", aprovador: "Aprovador", auditor: "Auditor", comprador_setorial: "Comprador Setorial" };
  const allowedRoles: AppRole[] = isOwner ? ["owner", "admin", "buyer", "solicitante", "aprovador", "auditor", "comprador_setorial"] : ["admin", "buyer", "solicitante", "aprovador", "auditor", "comprador_setorial"];
  const [selectedRole, setSelectedRole] = useState<Record<string, AppRole | "">>({});
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [usersRefreshTick, setUsersRefreshTick] = useState(0);
  const [adminsRefreshTick, setAdminsRefreshTick] = useState(0);
  const [pendingQ, setPendingQ] = useState("");



  const approveFn = useServerFn(approveBuyerApplication);
  const rejectFn = useServerFn(rejectBuyerApplication);
  const undoRejectFn = useServerFn(undoRejectBuyerApplication);
  const notifyApprovedFn = useServerFn(notifyUserApproved);

  const approve = async (app: App) => {
    const role = selectedRole[app.id];
    if (!role) {
      return toast.error("Selecione um perfil antes de aprovar o cadastro.");
    }
    if (role === "owner") return toast.error("Papel Proprietário não pode ser atribuído via aprovação.");
    if (!allowedRoles.includes(role)) return toast.error("Você não pode atribuir este nível.");
    setApprovingId(app.id);
    try {
      const res = await approveFn({ data: { application_id: app.id, role: role as Exclude<AppRole, "owner"> } });
      // Se aprovador, materializa alçadas solicitadas.
      if (role === "aprovador" && (res as any)?.user_id) {
        const reqDepts = ((app as any).requested_departments as string[] | null) ?? [];
        const reqCeil = Number((app as any).requested_ceiling ?? 0);
        const { error: cfgErr } = await (supabase as any)
          .from("approver_settings")
          .upsert(
            { user_id: (res as any).user_id, departments: reqDepts, teto_alcada: reqCeil || 2000 },
            { onConflict: "user_id" },
          );
        if (cfgErr) toast.warning("Aprovado, mas falhou ao salvar alçada: " + cfgErr.message);
      }
      // Fire-and-forget: envia o e-mail de aprovação sem travar a navegação.
      if (app.email) {
        void notifyApprovedFn({
          data: {
            email: app.email,
            nome: app.full_name || "Usuário",
            perfil: roleLabel[role] ?? String(role),
          },
        }).catch((e) => console.error("[email] notifyUserApproved falhou:", e));
      }
      toast.success(`Usuário aprovado com sucesso com o perfil de ${roleLabel[role]}!`, {
        description: `E-mail de confirmação enviado para ${app.email}.`,
      });
      await reload();
      setUsersRefreshTick((n) => n + 1);
    } catch (err) {
      toast.error(translateError(err, "Não foi possível aprovar o cadastro."));
    } finally {
      setApprovingId(null);
    }
  };

  const reject = async (app: App) => {
    setApps((prev) => prev.map((x) => (x.id === app.id ? { ...x, status: "rejected" as App["status"], decided_at: new Date().toISOString() } : x)));
    try {
      await rejectFn({ data: { application_id: app.id } });
      toast.success("Cadastro reprovado.", { description: `Simulação: notificação enviada para ${app.email}.` });
      reload();
    } catch (err) {
      toast.error(translateError(err, "Não foi possível reprovar o cadastro."));
    }
  };

  const undoReject = async (app: App) => {
    setApps((prev) => prev.map((x) => (x.id === app.id ? { ...x, status: "pending" as App["status"], decided_at: null } : x)));
    try {
      await undoRejectFn({ data: { application_id: app.id } });
      toast.success("Reprovação desfeita. O cadastro voltou para Pendente.");
    } catch (err) {
      toast.error(translateError(err, "Não foi possível desfazer a reprovação."));
    }
    reload();
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Painel Admin / Governança</h1>
          <p className="text-sm text-muted-foreground mt-1">Aprovar ou reprovar solicitações de cadastro de Compradores.</p>
        </div>
        <RelatoriosLink />
      </div>

      <EmailSettingsBlock />

      {(() => {
        const cleanNum = (v: string) => v.replace(/\D/g, "");
        const s = pendingQ.trim().toLowerCase();
        const sNum = cleanNum(s);
        const filteredApps = apps.filter((a) => {
          if (!s) return true;
          const text = [a.full_name, a.email, a.phone, a.cpf].map((v) => (v ?? "").toString().toLowerCase()).join(" ");
          if (text.includes(s)) return true;
          if (sNum && (cleanNum(a.cpf ?? "").includes(sNum) || cleanNum(a.phone ?? "").includes(sNum))) return true;
          return false;
        });
        return (
      <div className="rounded-2xl border bg-card shadow-sm overflow-hidden">
        <div className="p-4 border-b">
          <input
            value={pendingQ}
            onChange={(e) => setPendingQ(e.target.value)}
            placeholder="Buscar por Nome, Perfil, CPF ou Telefone..."
            className="w-full rounded-md border bg-background px-3 py-2 text-sm"
          />
        </div>
        <div className="overflow-auto scrollbar-thin max-h-[500px]">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground sticky top-0 z-10">
            <tr>
              <th className="text-left p-4">Nome</th>
              <th className="text-left p-4">Contato</th>
              <th className="text-left p-4">Áreas</th>
              <th className="text-left p-4">Status</th>
              <th className="text-right p-4">Ações</th>
            </tr>
          </thead>
          <tbody>
            {filteredApps.length === 0 && (
              <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">
                {apps.length === 0 ? "Nenhuma solicitação registrada." : "Nenhum usuário encontrado para esta busca."}
              </td></tr>
            )}
            {filteredApps.map((a) => (
              <tr key={a.id} className="border-t">
                <td className="p-4">
                  <div className="font-medium">{a.full_name}</div>
                  <div className="text-xs text-muted-foreground">{a.cpf}</div>
                </td>
                <td className="p-4">
                  <div className="flex items-center gap-1 text-xs"><Mail className="h-3 w-3" />{a.email}</div>
                  <div className="text-xs text-muted-foreground">{a.phone}</div>
                </td>
                <td className="p-4">
                  <div className="flex flex-wrap gap-1">
                    {a.checklist_types.map((t) => (
                      <span key={t} className="text-[11px] bg-accent text-accent-foreground px-2 py-0.5 rounded-full">{t}</span>
                    ))}
                  </div>
                  {a.checklist_types.includes("aprovador") && (
                    <div className="mt-1 text-[11px] text-cyan-800">
                      <div>
                        Alçada pretendida:{" "}
                        <strong>
                          {Number((a as any).requested_ceiling ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                        </strong>
                      </div>
                      <div>Depto(s): {((a as any).requested_departments ?? []).join(", ") || "—"}</div>
                    </div>
                  )}
                </td>
                <td className="p-4">
                  <StatusPill status={a.status} />
                </td>
                <td className="p-4 text-right">
                  {a.status === "pending" || a.status === "rejected" ? (
                    <div className="inline-flex items-center gap-2">
                      <select
                        value={selectedRole[a.id] ?? ""}
                        onChange={(e) => setSelectedRole((s) => ({ ...s, [a.id]: e.target.value as AppRole | "" }))}
                        className={`rounded-md border bg-background px-2 py-1.5 text-xs ${!selectedRole[a.id] ? "border-amber-400 ring-1 ring-amber-300" : ""}`}
                        title="Selecione o perfil a ser atribuído (obrigatório)"
                        required
                      >
                        <option value="">Selecione o perfil…</option>
                        {allowedRoles.map((r) => (
                          <option key={r} value={r}>{roleLabel[r]}</option>
                        ))}
                      </select>
                      <button
                        onClick={() => approve(a)}
                        disabled={!selectedRole[a.id] || approvingId === a.id}
                        className="inline-flex items-center gap-1 rounded-md bg-emerald-600 text-white px-3 py-1.5 text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
                        title={!selectedRole[a.id] ? "Selecione o perfil antes de aprovar" : "Aprovar cadastro"}
                      >
                        <Check className="h-3.5 w-3.5" /> {approvingId === a.id ? "Aprovando…" : "Aprovar"}
                      </button>
                      {a.status === "rejected" ? (
                        <button onClick={() => undoReject(a)}
                          className="inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-xs font-semibold hover:bg-muted">
                          Desfazer reprovação
                        </button>
                      ) : (
                      <button onClick={() => reject(a)}
                        className="inline-flex items-center gap-1 rounded-md bg-destructive text-destructive-foreground px-3 py-1.5 text-xs font-semibold hover:opacity-90">
                        <X className="h-3.5 w-3.5" /> Reprovar
                      </button>
                      )}
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      {a.decided_at ? `Decidido em ${new Date(a.decided_at).toLocaleDateString("pt-BR")}` : "—"}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        <div className="px-4 py-2 border-t bg-muted/20 text-xs text-muted-foreground">
          Exibindo {filteredApps.length} de {apps.length} {apps.length === 1 ? "solicitação" : "solicitações"}
        </div>
      </div>
        );
      })()}


      <RegisteredUsers refreshTick={usersRefreshTick} onChanged={() => setAdminsRefreshTick((t) => t + 1)} />

      {(isOwner || isAdmin) && <OwnerAdminManager refreshTick={adminsRefreshTick} onChanged={() => setUsersRefreshTick((t) => t + 1)} />}

      <MaterialBuyersPanel canManage />
      <SectoralMaterialsPanel />
    </div>
  );
}

function RegisteredUsers({
  restrictedTo,
  mode = "admin",
  groupByCategory = false,
  refreshTick = 0,
  onChanged,
}: {
  restrictedTo?: "solicitante";
  mode?: "admin" | "buyer" | "auditor";
  groupByCategory?: boolean;
  refreshTick?: number;
  onChanged?: () => void;
} = {}) {
  type Row = ProfileRow & { roles: string[]; created_at?: string };
  const { isOwner, isAdmin, user } = useAuth();
  const buyerOnly = mode === "buyer";
  const auditorOnly = mode === "auditor";
  const [rows, setRows] = useState<Row[]>([]);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Row | null>(null);
  const [deleting, setDeleting] = useState<Row | null>(null);
  const removedUserIds = useRef(new Set<string>());
  const deleteFn = useServerFn(deleteUserCompletely);
  const toggleActiveFn = useServerFn(setUserActiveState);

  const reload = async () => {
    const [{ data: profiles }, { data: roles }] = await Promise.all([
      (supabase as any).rpc("list_profiles_with_pii"),
      supabase.from("user_roles").select("user_id, role"),
    ]);
    const byUser = new Map<string, string[]>();
    (roles ?? []).forEach((r: any) => {
      const arr = byUser.get(r.user_id) ?? [];
      arr.push(r.role);
      byUser.set(r.user_id, arr);
    });
    setRows(usuariosNaoExcluidos((profiles ?? []).map((p: any) => ({ ...p, roles: byUser.get(p.id) ?? [] })), removedUserIds.current));
  };

  useEffect(() => { reload(); }, [refreshTick]);

  const roleLabel: Record<string, string> = { owner: "Proprietário", admin: "Administrador", buyer: "Comprador", solicitante: "Solicitante", aprovador: "Aprovador", auditor: "Auditor", comprador_setorial: "Comprador Setorial" };
  const roleStyle: Record<string, string> = {
    owner: "bg-amber-100 text-amber-800",
    admin: "bg-blue-100 text-blue-800",
    buyer: "bg-emerald-100 text-emerald-800",
    solicitante: "bg-violet-100 text-violet-800",
    aprovador: "bg-cyan-100 text-cyan-800",
    comprador_setorial: "bg-violet-100 text-violet-800",
    auditor: "bg-slate-200 text-slate-800",
  };

  const cleanNum = (v: string) => v.replace(/\D/g, "");
  const filtered = rows.filter((r) => {
    if (r.is_deleted || removedUserIds.current.has(r.id)) return false;
    // Auditor nunca enxerga Proprietários.
    if (auditorOnly && (r.roles.includes("owner") || isOwnerEmail(r.email))) return false;
    // Cadastros ainda não aprovados (sem perfil concedido) não aparecem em Usuários Registrados.
    if (r.roles.length === 0 && !isOwnerEmail(r.email)) return false;
    // Comprador/Auditor: Gestão de Solicitantes filtra usuários que TÊM (apenas) o perfil solicitante.
    if (restrictedTo === "solicitante") {
      if (!r.roles.includes("solicitante")) return false;
      if (auditorOnly && r.roles.some((role) => role !== "solicitante")) return false;
    }
    const s = q.trim().toLowerCase();
    if (!s) return true;
    const sNum = cleanNum(s);
    const roleNames = r.roles.map((x) => (roleLabel[x] ?? x)).join(" ");
    const bag = [r.full_name, r.email, r.phone, roleNames]
      .map((v) => (v ?? "").toString().toLowerCase())
      .join(" ");
    if (bag.includes(s)) return true;
    if (sNum && (cleanNum(r.cpf ?? "").includes(sNum) || cleanNum(r.phone ?? "").includes(sNum))) return true;
    return false;
  });



  const isOwnerRow = (u: Row) => u.roles.includes("owner") || isOwnerEmail(u.email);

  const deleteMutation = useMutation({
    mutationFn: (row: Row) => deleteFn({ data: { user_id: row.id } }),
    onMutate: (row: Row) => {
      const index = rows.findIndex((current) => current.id === row.id);
      removedUserIds.current.add(row.id);
      setRows((current) => usuariosNaoExcluidos(current, removedUserIds.current));
      setDeleting(null);
      return { index };
    },
    onSuccess: () => {
      toast.success("Usuário excluído com sucesso.");
      void reload();
      onChanged?.();
    },
    onError: (error, row, context) => {
      removedUserIds.current.delete(row.id);
      setRows((current) => restaurarUsuario(current, row, context?.index ?? current.length));
      toast.error(translateError(error instanceof Error ? error.message : "Falha ao excluir usuário."));
    },
  });

  const confirmDelete = () => {
    if (!deleting || deleteMutation.isPending) return;
    deleteMutation.mutate(deleting);
  };

  const toggleActive = async (u: Row) => {
    const newState = !(u.is_active ?? true);
    const verb = newState ? "reativar" : "inativar";
    const losesAdmin = !newState && u.roles.includes("admin");
    if (!confirm(`Confirma ${verb} o acesso de ${u.full_name || u.email}?${losesAdmin ? "\n\nAtenção: ao ser inativado, o usuário perde o cargo de Administrador." : ""}`)) return;
    try {
      await toggleActiveFn({ data: { user_id: u.id, active: newState } });
      onChanged?.();
      toast.success(newState ? "Usuário reativado." : losesAdmin ? "Usuário inativado e removido do cargo de Administrador." : "Usuário inativado. Acesso bloqueado até reativação.");
      reload();
    } catch (e: any) {
      toast.error(e?.message || "Falha ao alterar status.");
    }
  };

  return (
    <div className="mt-10 rounded-2xl border bg-card shadow-sm overflow-hidden">
      <div className="p-5 border-b flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">{restrictedTo === "solicitante" ? "Solicitantes" : "Usuários registrados"}</h2>
          <p className="text-xs text-muted-foreground">
            {auditorOnly
              ? "Auditor: exclusão restrita aos usuários com o perfil Solicitante. Demais ações são bloqueadas."
              : buyerOnly
                ? "Ative ou inative o acesso dos Solicitantes. Demais gestões são exclusivas do Administrador."
                : "Edite os dados cadastrais ou exclua usuários. Proprietários não podem ser excluídos."}
          </p>
        </div>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar por Nome, Perfil, CPF ou Telefone..."
          className="rounded-md border bg-background px-3 py-1.5 text-sm w-full sm:w-80"
        />
      </div>
      <div className="overflow-auto scrollbar-thin max-h-[500px]">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground sticky top-0 z-10">
            <tr>
              <th className="text-left p-4">Nome</th>
              <th className="text-left p-4">Contato</th>
              <th className="text-left p-4">Nível(is)</th>
              <th className="text-left p-4">Cadastro</th>
              <th className="text-right p-4">Ações</th>
            </tr>

          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">
                {rows.length === 0 ? "Nenhum usuário encontrado." : "Nenhum usuário encontrado para esta busca."}
              </td></tr>
            )}

            {(() => {
              const renderRow = (u: Row) => {
                const owner = isOwnerRow(u);
                const isSelf = u.id === user?.id;
                const targetIsAdmin = u.roles.includes("admin");
                const protectedBlocked = isProtectedUserEmail(u.email) && !isOwner;
                const adminBlocked = (targetIsAdmin && !isOwner) || protectedBlocked;
                const canManage = !owner && !isSelf && !adminBlocked;
                const canDelete = canManage && (auditorOnly ? u.roles.includes("solicitante") && !u.roles.some((r) => r !== "solicitante") : !buyerOnly);
                const canToggle = canManage && !auditorOnly;
                const canEdit = !auditorOnly && !owner && !protectedBlocked;
                const active = u.is_active ?? true;
                const blockedTitle = owner
                  ? "Proprietários são intocáveis"
                  : protectedBlocked
                    ? "Usuário gerenciado exclusivamente pelo Proprietário"
                  : adminBlocked
                    ? "Somente o Proprietário pode gerenciar Administradores"
                    : isSelf
                      ? "Você não pode alterar o próprio usuário"
                      : auditorOnly
                        ? "Auditor: somente leitura"
                        : "";
                return (
                  <tr key={u.id} className={`border-t ${!active ? "bg-red-50/40" : ""}`}>
                    <td className="p-4">
                      <div className="font-medium flex items-center gap-2">
                        {u.full_name || "—"}
                        {!active && (
                          <span className="text-[10px] uppercase tracking-wider bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-semibold">Inativo</span>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">{u.cpf || ""}</div>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-1 text-xs"><Mail className="h-3 w-3" />{u.email}</div>
                      <div className="text-xs text-muted-foreground">{u.phone}</div>
                    </td>
                    <td className="p-4">
                      {u.roles.length === 0 ? (
                        <span className="text-[11px] bg-muted text-muted-foreground px-2 py-0.5 rounded-full">Sem nível (pendente)</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {u.roles.map((r) => (
                            <span key={r} className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${roleStyle[r] ?? "bg-accent text-accent-foreground"}`}>
                              {roleLabel[r] ?? r}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="p-4 text-xs text-muted-foreground">
                      {u.created_at ? new Date(u.created_at).toLocaleDateString("pt-BR") : "—"}
                    </td>
                    <td className="p-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        {!buyerOnly && !auditorOnly && (
                          <button
                            onClick={() => canEdit && setEditing(u)}
                            disabled={!canEdit}
                            className="inline-flex items-center gap-1 rounded-md border bg-background px-3 py-1.5 text-xs font-semibold hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed"
                            title={canEdit ? "Editar dados do usuário" : blockedTitle || "Sem permissão"}
                          >
                            <Pencil className="h-3.5 w-3.5" /> Editar
                          </button>
                        )}
                        {!auditorOnly && (
                          <button
                            onClick={() => canToggle && toggleActive(u)}
                            disabled={!canToggle}
                            className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed ${
                              active
                                ? "bg-amber-500 text-white hover:bg-amber-600"
                                : "bg-emerald-600 text-white hover:bg-emerald-700"
                            }`}
                            title={canToggle ? (active ? "Inativar acesso" : "Reativar acesso") : blockedTitle || "Sem permissão"}
                          >
                            {active ? (<><Ban className="h-3.5 w-3.5" /> Inativar</>) : (<><RotateCcw className="h-3.5 w-3.5" /> Reativar</>)}
                          </button>
                        )}
                        {(!buyerOnly || auditorOnly) && (
                          <button
                            onClick={() => canDelete && setDeleting(u)}
                            disabled={!canDelete}
                            className="inline-flex items-center gap-1 rounded-md bg-destructive text-destructive-foreground px-3 py-1.5 text-xs font-semibold hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
                            title={canDelete ? "Excluir usuário" : blockedTitle || "Sem permissão"}
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Excluir
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              };

              if (!groupByCategory) return filtered.map(renderRow);

              const CATS: { key: string; label: string; test: (r: Row) => boolean }[] = [
                { key: "solicitante", label: "Solicitantes", test: (r) => r.roles.includes("solicitante") },
                { key: "buyer", label: "Compradores", test: (r) => r.roles.includes("buyer") && !r.roles.includes("solicitante") },
                { key: "aprovador", label: "Aprovadores", test: (r) => r.roles.includes("aprovador") && !r.roles.includes("solicitante") && !r.roles.includes("buyer") },
                { key: "outros", label: "Administradores e outros", test: (r) => !r.roles.some((x) => ["solicitante", "buyer", "aprovador"].includes(x)) },
              ];
              return CATS.map((cat) => {
                const items = filtered.filter(cat.test);
                if (items.length === 0) return null;
                return (
                  <Fragment key={cat.key}>
                    <tr className="bg-muted/60">
                      <td colSpan={5} className="px-4 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {cat.label} <span className="ml-1 text-muted-foreground/70">({items.length})</span>
                      </td>
                    </tr>
                    {items.map(renderRow)}
                  </Fragment>
                );
              });
            })()}
          </tbody>

        </table>
      </div>
      <div className="px-4 py-2 border-t bg-muted/20 text-xs text-muted-foreground">
        Exibindo {filtered.length} de {rows.length} {rows.length === 1 ? "usuário" : "usuários"}
      </div>



      {editing && (
        <EditUserModal
          row={editing}
          cadastroOnly={buyerOnly || (editing.roles.includes("admin") && !isOwner)}
          allowedRoles={isOwner ? ["owner", "buyer", "solicitante", "aprovador", "auditor", "comprador_setorial"] : ["buyer", "solicitante", "aprovador", "auditor", "comprador_setorial"]}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); reload(); onChanged?.(); }}
        />
      )}


      {deleting && (
        <ConfirmDeleteModal
          row={deleting}
          busy={deleteMutation.isPending}
          onCancel={() => setDeleting(null)}
          onConfirm={confirmDelete}
        />
      )}
    </div>
  );
}

const TETO_OPCOES = [2000, 5000, 10000, 30000, 200000];

function EditUserModal({ row, allowedRoles, cadastroOnly = false, onClose, onSaved }: { row: ProfileRow & { roles: string[] }; allowedRoles: string[]; cadastroOnly?: boolean; onClose: () => void; onSaved: () => void }) {
  const [full_name, setFullName] = useState(row.full_name ?? "");
  const [email, setEmail] = useState(row.email ?? "");
  const [cpf, setCpf] = useState(row.cpf ?? "");
  const [phone, setPhone] = useState(row.phone ?? "");
  const currentRole = isOwnerEmail(row.email) ? "owner" : perfilOperacional(row.roles);
  const [role, setRole] = useState<string>(currentRole);
  const [saving, setSaving] = useState(false);
  const [departments, setDepartments] = useState<string[]>([]);
  const [teto, setTeto] = useState<number>(2000);
  const [deptFilter, setDeptFilter] = useState("");
  const updateRoleFn = useServerFn(updateUserRole);
  const updateEmailFn = useServerFn(updateUserEmail);

  const roleLabel: Record<string, string> = { owner: "Proprietário", admin: "Administrador", buyer: "Comprador", solicitante: "Solicitante", aprovador: "Aprovador", auditor: "Auditor", comprador_setorial: "Comprador Setorial" };

  // Carrega configuração existente do Aprovador
  useEffect(() => {
    (async () => {
      const { data } = await (supabase as any)
        .from("approver_settings")
        .select("departments, teto_alcada")
        .eq("user_id", row.id)
        .maybeSingle();
      if (data) {
        setDepartments((data.departments as string[]) ?? []);
        setTeto(Number(data.teto_alcada) || 2000);
      }
    })();
  }, [row.id]);

  const save = async () => {
    if (!full_name.trim()) return toast.error("Informe o nome.");
    const newEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
      return toast.error("Informe um e-mail válido.");
    }
    if (!cadastroOnly && role === "aprovador") {
      if (departments.length === 0) return toast.error("Selecione ao menos um departamento vinculado.");
      if (!TETO_OPCOES.includes(teto)) return toast.error("Selecione um teto de alçada válido.");
    }
    setSaving(true);
    try {
      // 1) Atualiza dados de perfil (exceto e-mail — o e-mail é sincronizado
      //    de forma atômica com auth.users pelo server function abaixo).
      // 2) Sincroniza SEMPRE o e-mail com auth.users (fonte da verdade para
      //    login). O server é idempotente: se auth.users já casa com o
      //    e-mail informado, apenas reconcilia o profile sem tocar na senha
      //    nem forçar logout. Se houve mudança real, retorna changed=true.
      const emailResult = (await updateEmailFn({
        data: { user_id: row.id, email: newEmail, full_name: full_name.trim(), cpf: cpf.trim(), phone: phone.trim() },
      })) as { ok: boolean; changed?: boolean; auth_updated?: boolean };

      if (!cadastroOnly && role !== currentRole && allowedRoles.includes(role)) {
        await updateRoleFn({ data: { user_id: row.id, role: role as any } });
      }

      if (!cadastroOnly && role === "aprovador") {
        const { error: cfgErr } = await (supabase as any)
          .from("approver_settings")
          .upsert({ user_id: row.id, departments, teto_alcada: teto }, { onConflict: "user_id" });
        if (cfgErr) throw cfgErr;
      }

      if (emailResult?.changed) {
        toast.success(
          "E-mail de cadastro e login atualizado com sucesso! A senha de acesso permanece a mesma.",
          { duration: 6000 },
        );
      } else {
        toast.success("Usuário atualizado.");
      }
      onSaved();
    } catch (e: any) {
      toast.error(translateError(e, "Falha ao atualizar usuário."));
    } finally {
      setSaving(false);
    }
  };


  const allSelected = departments.length >= DEPARTAMENTOS_APOLLO.length;

  const toggleDept = (d: string) => {
    if (allSelected) return; // desabilitado quando "Todos" está marcado
    setDepartments((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));
  };

  const toggleAllDepartments = () => {
    if (allSelected) setDepartments([]);
    else setDepartments([...DEPARTAMENTOS_APOLLO]);
  };

  const filteredDepts = deptFilter
    ? DEPARTAMENTOS_APOLLO.filter((d) => d.toLowerCase().includes(deptFilter.toLowerCase()))
    : DEPARTAMENTOS_APOLLO;

  const selectAllFiltered = () => {
    if (allSelected) return;
    setDepartments((prev) => Array.from(new Set([...prev, ...filteredDepts])));
  };
  const clearAllFiltered = () => {
    if (allSelected) return;
    const set = new Set(filteredDepts);
    setDepartments((prev) => prev.filter((d) => !set.has(d)));
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-card rounded-2xl shadow-xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">Editar usuário</h3>
          <button onClick={onClose} className="p-1 hover:bg-accent rounded-md"><X className="h-4 w-4" /></button>
        </div>
        <div className="space-y-3">
          <Field label="Nome completo" value={full_name} onChange={setFullName} />
          <Field label="E-mail" value={email} onChange={setEmail} type="email" />
          <Field label="CPF" value={cpf} onChange={setCpf} />
          <Field label="Telefone" value={phone} onChange={setPhone} />
          {!cadastroOnly && (<>
          <label className="block">
            <span className="text-xs font-medium text-muted-foreground">Nível de acesso</span>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
            >
              {!currentRole && <option value="">Sem perfil operacional</option>}
              {allowedRoles.map((r) => (
                <option key={r} value={r}>{roleLabel[r] ?? r}</option>
              ))}
            </select>
          </label>

          <p className="text-xs text-muted-foreground">
            O cargo de Administrador é gerenciado separadamente em Gerenciar Administradores.
          </p>

          {role === "aprovador" && (
            <div className="rounded-lg border-2 border-cyan-200 bg-cyan-50/50 p-3 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-cyan-800">Governança do Aprovador</div>

              <label className="block">
                <span className="text-xs font-medium text-muted-foreground">Teto de Alçada Permitido</span>
                <select
                  value={teto}
                  onChange={(e) => setTeto(Number(e.target.value))}
                  className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
                >
                  {TETO_OPCOES.map((v) => (
                    <option key={v} value={v}>
                      {v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                    </option>
                  ))}
                </select>
              </label>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    Departamentos Vinculados ({allSelected ? "Todos" : `${departments.length} selecionado${departments.length === 1 ? "" : "s"}`})
                  </span>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-cyan-800 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleAllDepartments}
                    />
                    Todos os Departamentos
                  </label>
                </div>
                <input
                  type="text"
                  value={deptFilter}
                  onChange={(e) => setDeptFilter(e.target.value)}
                  placeholder="Buscar departamento…"
                  disabled={allSelected}
                  className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                />
                {!allSelected && deptFilter && filteredDepts.length > 0 && (
                  <div className="mt-1 flex items-center gap-2 text-[11px]">
                    <button type="button" onClick={selectAllFiltered}
                      className="rounded border border-cyan-300 bg-white px-2 py-0.5 text-cyan-800 hover:bg-cyan-100">
                      + Selecionar todos encontrados ({filteredDepts.length})
                    </button>
                    <button type="button" onClick={clearAllFiltered}
                      className="rounded border px-2 py-0.5 text-muted-foreground hover:bg-muted">
                      Limpar encontrados
                    </button>
                  </div>
                )}
                <div className={`mt-2 max-h-48 overflow-y-auto rounded-md border bg-background p-2 space-y-1 ${allSelected ? "opacity-60" : ""}`}>
                  {(allSelected ? DEPARTAMENTOS_APOLLO : filteredDepts).slice(0, 200).map((d) => (
                    <label key={d} className={`flex items-center gap-2 text-xs rounded px-1 py-0.5 ${allSelected ? "cursor-not-allowed" : "hover:bg-muted/60 cursor-pointer"}`}>
                      <input
                        type="checkbox"
                        checked={allSelected || departments.includes(d)}
                        disabled={allSelected}
                        onChange={() => toggleDept(d)}
                      />
                      <span className="truncate">{d}</span>
                    </label>
                  ))}
                  {!allSelected && filteredDepts.length === 0 && (
                    <p className="text-[10px] text-muted-foreground p-1">Nenhum departamento encontrado para "{deptFilter}".</p>
                  )}
                  {!allSelected && filteredDepts.length > 200 && (
                    <p className="text-[10px] text-muted-foreground p-1">Refine a busca para ver mais resultados.</p>
                  )}
                </div>
                {allSelected && (
                  <p className="mt-1 text-[11px] text-cyan-800">
                    Este aprovador atenderá <strong>qualquer departamento</strong>. Desmarque "Todos os Departamentos" para escolher individualmente.
                  </p>
                )}
              </div>
            </div>
          )}
          </>)}

          <p className="text-[11px] text-muted-foreground">
            O e-mail informado aqui passa a ser o e-mail de login do usuário, para todos os fins. A senha continua a mesma.
          </p>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button onClick={onClose} className="rounded-md border px-4 py-2 text-sm">Cancelar</button>
          <button onClick={save} disabled={saving}
            className="rounded-md bg-primary text-primary-foreground px-4 py-2 text-sm font-semibold disabled:opacity-60">
            {saving ? "Salvando…" : "Salvar"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, type = "text" }: { label: string; value: string; onChange: (v: string) => void; type?: string }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
      />
    </label>
  );
}

function ConfirmDeleteModal({ row, busy, onCancel, onConfirm }: { row: ProfileRow; busy: boolean; onCancel: () => void; onConfirm: () => void }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={onCancel}>
      <div className="bg-card rounded-2xl shadow-xl w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-100 text-red-700 flex items-center justify-center shrink-0">
            <Trash2 className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-lg font-semibold">Excluir usuário?</h3>
            <p className="text-sm text-muted-foreground mt-1">
              Esta ação removerá permanentemente <strong>{row.full_name || row.email}</strong> e todos os seus dados associados. Não é possível desfazer.
            </p>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button onClick={onCancel} disabled={busy} className="rounded-md border px-4 py-2 text-sm">Cancelar</button>
          <button onClick={onConfirm} disabled={busy}
            className="rounded-md bg-destructive text-destructive-foreground px-4 py-2 text-sm font-semibold disabled:opacity-60">
            {busy ? "Excluindo…" : "Excluir definitivamente"}
          </button>
        </div>
      </div>
    </div>
  );
}


function OwnerAdminManager({ refreshTick = 0, onChanged }: { refreshTick?: number; onChanged?: () => void } = {}) {
  const [admins, setAdmins] = useState<Array<RoleRow & { profile?: ProfileRow }>>([]);
  const [approvedBuyers, setApprovedBuyers] = useState<Array<RoleRow & { profile?: ProfileRow; origens?: string[] }>>([]);
  const { isOwner: callerIsOwner, user: caller } = useAuth();

  const reload = async () => {
    const { data: roles } = await supabase
      .from("user_roles")
      .select("user_id, role")
      .in("role", ["admin", "buyer", "aprovador", "comprador_setorial", "owner"]);
    const ids = Array.from(new Set((roles ?? []).map((r) => r.user_id)));
    let profiles: ProfileRow[] = [];
    if (ids.length) {
      const { data } = await supabase.from("profiles").select("id, full_name, email, is_active, is_deleted").in("id", ids);
      profiles = (data ?? []) as ProfileRow[];
    }
    const decorate = (r: RoleRow) => ({ ...r, profile: profiles.find((p) => p.id === r.user_id) });
    setAdmins(((roles ?? []).filter((r) => r.role === "admin") as RoleRow[]).map(decorate));
    // Usuário inativo é inelegível para promoção: some da lista de compradores elegíveis.
    // Elegíveis: Compradores e Aprovadores ativos. Comprador Setorial e Proprietário não entram.
    const all = (roles ?? []) as RoleRow[];
    const excluidos = new Set(all.filter((r) => r.role === "comprador_setorial" || r.role === "owner").map((r) => r.user_id));
    const origensPorUsuario = new Map<string, string[]>();
    for (const r of all) {
      if ((r.role === "buyer" || r.role === "aprovador") && !excluidos.has(r.user_id)) {
        const lista = origensPorUsuario.get(r.user_id) ?? [];
        lista.push(r.role === "buyer" ? "Comprador" : "Aprovador");
        origensPorUsuario.set(r.user_id, lista);
      }
    }
    setApprovedBuyers(
      Array.from(origensPorUsuario.entries())
        .map(([user_id, origens]) => ({ ...decorate({ user_id, role: "buyer" } as RoleRow), origens }))
        .filter((b) => isEligibleForAdmin(b.profile as any) && !isOwnerEmail(b.profile?.email))
        .sort((a, b) => (a.profile?.full_name ?? "").localeCompare(b.profile?.full_name ?? "", "pt-BR")),
    );
  };

  useEffect(() => { reload(); }, [refreshTick]);

  const promote = async (uid: string) => {
    const target = approvedBuyers.find((b) => b.user_id === uid);
    if (!isEligibleForAdmin(target?.profile as any)) return toast.error("Usuário inativo não pode ser promovido a Administrador.");
    const { error } = await supabase.from("user_roles").insert({ user_id: uid, role: "admin" });
    if (error) return toast.error(translateError(error, "Não foi possível promover o usuário."));
    toast.success("Usuário promovido a Administrador.");
    reload();
    onChanged?.();
  };

  const demote = async (uid: string) => {
    const { error } = await supabase.from("user_roles").delete().eq("user_id", uid).eq("role", "admin");
    if (error) return toast.error(translateError(error, "Não foi possível remover o papel de administrador."));
    toast.success("Papel de Administrador removido.");
    reload();
    onChanged?.();
  };

  const adminIds = new Set(admins.map((a) => a.user_id));
  const buyersOnly = approvedBuyers.filter((b) => !adminIds.has(b.user_id));

  const [adminQ, setAdminQ] = useState("");
  const [buyerQ, setBuyerQ] = useState("");
  const matches = (row: RoleRow & { profile?: ProfileRow }, q: string) => {
    const s = q.trim().toLowerCase();
    if (!s) return true;
    return [row.profile?.full_name, row.profile?.email].some((v) => (v ?? "").toString().toLowerCase().includes(s));
  };
  const filteredAdmins = admins.filter((a) => matches(a, adminQ));
  const filteredBuyers = buyersOnly.filter((b) => matches(b, buyerQ));

  return (
    <div className="mt-10 rounded-2xl border bg-card shadow-sm overflow-hidden">
      <div className="p-5 border-b flex items-center gap-3 bg-gradient-to-r from-amber-50 to-transparent">
        <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
          <Crown className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Gerenciar Administradores</h2>
          <p className="text-xs text-muted-foreground">
            Proprietário e Administradores podem promover Compradores ou Aprovadores a Administrador, ou revogar o papel.
          </p>
        </div>
      </div>

      <div className="grid md:grid-cols-2 divide-y md:divide-y-0 md:divide-x">
        <div className="p-5 flex flex-col">
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2"><ShieldAlert className="h-4 w-4 text-primary" /> Administradores atuais</h3>
          <input
            value={adminQ}
            onChange={(e) => setAdminQ(e.target.value)}
            placeholder="Buscar por Nome, Perfil, CPF ou Telefone..."
            className="mb-3 rounded-md border bg-background px-3 py-1.5 text-sm"
          />
          <div className="overflow-auto scrollbar-thin max-h-[450px]">
            {admins.length === 0 ? (
              <p className="text-xs text-muted-foreground">Nenhum administrador além do Proprietário.</p>
            ) : filteredAdmins.length === 0 ? (
              <p className="text-xs text-muted-foreground">Nenhum usuário encontrado para esta busca.</p>
            ) : (
              <ul className="space-y-2">
                {filteredAdmins.map((a) => (
                  <li key={a.user_id} className="flex items-center justify-between rounded-md border p-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{a.profile?.full_name || "—"}</div>
                      <div className="text-xs text-muted-foreground truncate">{a.profile?.email}</div>
                    </div>
                    {(a.user_id === caller?.id || isOwnerEmail(a.profile?.email) || (isProtectedUserEmail(a.profile?.email) && !callerIsOwner)) ? (
                      <span className="text-[11px] text-muted-foreground">{a.user_id === caller?.id ? "Você" : "Protegido"}</span>
                    ) : (
                    <button
                      onClick={() => demote(a.user_id)}
                      className="inline-flex items-center gap-1 rounded-md bg-destructive text-destructive-foreground px-3 py-1.5 text-xs font-semibold hover:opacity-90"
                    >
                      <UserMinus className="h-3.5 w-3.5" /> Revogar
                    </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="mt-3 pt-2 border-t text-xs text-muted-foreground">
            Exibindo {filteredAdmins.length} de {admins.length} {admins.length === 1 ? "administrador" : "administradores"}
          </div>
        </div>

        <div className="p-5 flex flex-col">
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2"><UserPlus className="h-4 w-4 text-primary" /> Compradores e Aprovadores elegíveis</h3>
          <input
            value={buyerQ}
            onChange={(e) => setBuyerQ(e.target.value)}
            placeholder="Buscar por Nome, Perfil, CPF ou Telefone..."
            className="mb-3 rounded-md border bg-background px-3 py-1.5 text-sm"
          />
          <div className="overflow-auto scrollbar-thin max-h-[450px]">
            {buyersOnly.length === 0 ? (
              <p className="text-xs text-muted-foreground">Nenhum comprador ou aprovador disponível para promoção.</p>
            ) : filteredBuyers.length === 0 ? (
              <p className="text-xs text-muted-foreground">Nenhum usuário encontrado para esta busca.</p>
            ) : (
              <ul className="space-y-2">
                {filteredBuyers.map((b) => (
                  <li key={b.user_id} className="flex items-center justify-between rounded-md border p-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{b.profile?.full_name || "—"}</div>
                      <div className="text-xs text-muted-foreground truncate">{b.profile?.email}</div>
                      <div className="mt-1 flex gap-1">
                        {(b.origens ?? []).map((o) => (
                          <span key={o} className="text-[10px] rounded-full bg-muted px-2 py-0.5 font-medium">{o}</span>
                        ))}
                      </div>
                    </div>
                    {isProtectedUserEmail(b.profile?.email) && !callerIsOwner ? (
                      <span className="text-[11px] text-muted-foreground">Protegido</span>
                    ) : (
                    <button
                      onClick={() => promote(b.user_id)}
                      className="inline-flex items-center gap-1 rounded-md bg-emerald-600 text-white px-3 py-1.5 text-xs font-semibold hover:bg-emerald-700"
                    >
                      <UserPlus className="h-3.5 w-3.5" /> Promover
                    </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="mt-3 pt-2 border-t text-xs text-muted-foreground">
            Exibindo {filteredBuyers.length} de {buyersOnly.length} {buyersOnly.length === 1 ? "usuário elegível" : "usuários elegíveis"}
          </div>
        </div>
      </div>
    </div>

  );
}

function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    pending: "bg-amber-100 text-amber-800",
    approved: "bg-emerald-100 text-emerald-800",
    rejected: "bg-red-100 text-red-800",
  };
  const label: Record<string, string> = { pending: "Pendente", approved: "Aprovado", rejected: "Reprovado" };
  return <span className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-semibold ${map[status]}`}>{label[status]}</span>;
}

function RelatoriosLink() {
  return (
    <Link
      to="/admin/relatorios"
      className="inline-flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-4 py-2.5 text-sm font-medium text-primary hover:bg-primary/10 transition-colors shadow-sm"
      title="Abrir Relatórios de Auditoria e Gestão"
    >
      <BarChart3 className="h-4 w-4" />
      Relatórios de Auditoria e Gestão
    </Link>
  );
}

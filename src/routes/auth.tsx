import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { isOwnerEmail } from "@/lib/owner-emails";
import { Field, inputCls } from "@/components/forms/FormShell";
import { ShieldCheck } from "lucide-react";
import { maskPhone } from "@/lib/masks";
import { DEPARTAMENTOS_APOLLO } from "@/lib/apollo-data";
import { submitBuyerApplication, registerBuyerApplicant } from "@/lib/buyer-applications.functions";
import { translateError } from "@/lib/error-messages";
import logoAsset from "../assets/logo-motormac.png.asset.json";



export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { property: "og:title", content: "Entrar ou Cadastrar — Motormac" },
      { property: "og:description", content: "Acesso de compradores aprovados e cadastro para novos compradores." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },

      { title: "Entrar ou Cadastrar — Motormac" },
      { name: "description", content: "Acesso de compradores aprovados e cadastro para novos compradores." },
    ],
  }),
  component: AuthPage,
});

const CHECKLISTS = [
  { id: "materiais", label: "Solicitação de Compras" },
  { id: "compras", label: "Compra de Peças" },
  { id: "contratos", label: "Contratos" },
  { id: "frete", label: "Frete" },
];

const passwordChecks = (p: string) => ({
  length: p.length >= 8,
  letter: /[A-Za-z]/.test(p),
  number: /[0-9]/.test(p),
  symbol: /[^A-Za-z0-9]/.test(p),
});
const isStrongPassword = (p: string) => {
  const c = passwordChecks(p);
  return c.length && c.letter && c.number && c.symbol;
};

function AuthPage() {
  const navigate = useNavigate();
  const { user, loading, isAdmin, isBuyer, isSolicitante, isApprover, isAuditor, isSectoralBuyer } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");

  useEffect(() => {
    if (loading || !user) return;
    const hasAnyRole = isAdmin || isBuyer || isApprover || isAuditor || isSolicitante || isSectoralBuyer;
    if (hasAnyRole) navigate({ to: isSectoralBuyer && !isAdmin && !isBuyer && !isApprover && !isAuditor && !isSolicitante ? "/kanban" : "/" });
    else navigate({ to: "/pending" });
  }, [user, loading, isAdmin, isBuyer, isSolicitante, isApprover, isAuditor, isSectoralBuyer, navigate]);


  return (
    <div className="flex min-h-[calc(100vh-8rem)] flex-col items-center justify-center px-4 sm:px-6 py-10 gap-6">
      <div className="flex flex-col items-center gap-3">
        <img src={`https://centralcomprasmotormac.lovable.app${logoAsset.url}`} alt="Motormac" className="h-[5.2rem] w-auto object-contain" />
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Central de Compras Motormac</h1>
      </div>
      <div className={`w-full rounded-2xl border bg-card shadow-sm overflow-hidden ${mode === "signin" ? "max-w-md" : "max-w-5xl"}`}>
        <div className="h-2 bg-gradient-to-r from-[var(--primary)] to-[var(--primary-glow)]" />
        <div className="p-6 sm:p-8 border-b flex flex-col items-center gap-3 text-center">
          <div className="w-11 h-11 rounded-xl flex items-center justify-center bg-accent text-primary">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {mode === "signin" ? "Entrar na plataforma" : "Cadastro de Usuário"}
            </h1>
            <p className="text-sm text-muted-foreground mt-1 text-center">
            {mode === "signin"
                ? "Acesso liberado após aprovação do time de Compras."
                : "Preencha seus dados - sua solicitação será avaliada pelo time de Compras."}
            </p>
          </div>
        </div>
        <div className="p-6 sm:p-8">
          {mode === "signin" ? <SignInForm /> : <SignUpForm onDone={() => setMode("signin")} />}
          <div className="mt-6 pt-4 border-t text-sm text-muted-foreground text-center">
            {mode === "signin" ? "Novo por aqui?" : "Já tem cadastro?"}{" "}
            <button
              onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
              className="font-medium text-primary hover:underline"
            >
              {mode === "signin" ? "Solicitar cadastro" : "Entrar"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}


function SignInForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const navigate = useNavigate();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setBusy(false);
      return toast.error(translateError(error, "E-mail ou senha incorretos. Por favor, tente novamente."));
    }
    const uid = data.user?.id;
    const emailLogged = data.user?.email ?? email;
    let owner = isOwnerEmail(emailLogged);

    // BLOQUEIO IMEDIATO: usuários inativos ou excluídos não podem logar.
    // Proprietários (por e-mail) nunca podem ser bloqueados.
    if (uid && !owner) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("is_active, is_deleted")
        .eq("id", uid)
        .maybeSingle();
      if (profile && ((profile as any).is_deleted === true || (profile as any).is_active === false)) {
        await supabase.auth.signOut();
        setBusy(false);
        return toast.error(
          (profile as any).is_deleted
            ? "Este acesso foi excluído. Contate o time de Compras."
            : "Seu acesso está inativado. Contate o time de Compras para reativar.",
          { duration: 6000 },
        );
      }
    }

    setBusy(false);
    let admin = false, buyer = false, solicitante = false, approver = false, auditor = false, setorial = false;
    if (uid) {
      const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", uid);
      owner = owner || (roles ?? []).some((r) => r.role === "owner");
      admin = (roles ?? []).some((r) => r.role === "admin");
      buyer = (roles ?? []).some((r) => r.role === "buyer");
      solicitante = (roles ?? []).some((r) => r.role === "solicitante");
      approver = (roles ?? []).some((r) => r.role === "aprovador");
      auditor = (roles ?? []).some((r) => r.role === "auditor");
      setorial = (roles ?? []).some((r) => (r.role as string) === "comprador_setorial");
    }
    // Notificação de boas-vindas: EXATAMENTE o perfil logado.
    // Se o usuário acumular mais de um papel, não emitimos toast (evita rótulo errado).
    const matched: string[] = [];
    if (owner) matched.push("Proprietário");
    if (admin) matched.push("Administrador");
    if (auditor) matched.push("Auditor");
    if (buyer) matched.push("Comprador");
    if (approver) matched.push("Aprovador");
    if (solicitante) matched.push("Solicitante");
    if (setorial) matched.push("Comprador Setorial");

    const hasAny = matched.length > 0;
    if (hasAny) {
      if (matched.length === 1) {
        sessionStorage.setItem("welcomeProfile", matched[0]);
      } else {
        sessionStorage.removeItem("welcomeProfile");
      }
      navigate({ to: matched.length === 1 && setorial ? "/kanban" : "/" });
    } else {
      toast.info("Seu cadastro ainda está aguardando aprovação do proprietário.");
      navigate({ to: "/pending" });
    }


  };


  return (
    <>
      <form onSubmit={submit} className="grid gap-4">
        <Field label="E-mail" required>
          <input type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Field label="Senha" required>
          <input type="password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        <div className="-mt-2 text-right">
          <button
            type="button"
            onClick={() => setForgotOpen(true)}
            className="text-xs text-primary hover:underline"
          >
            Esqueci minha senha
          </button>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="w-full inline-flex items-center justify-center rounded-md bg-primary px-4 py-1.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
        >
          {busy ? "Entrando..." : "Entrar"}
        </button>
      </form>
      {forgotOpen && <ForgotPasswordModal initialEmail={email} onClose={() => setForgotOpen(false)} />}
    </>
  );
}

function ForgotPasswordModal({ initialEmail, onClose }: { initialEmail: string; onClose: () => void }) {
  const [email, setEmail] = useState(initialEmail);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error("Informe um e-mail válido.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    if (error) return toast.error(translateError(error, "Não foi possível enviar o e-mail de recuperação. Tente novamente."));
    toast.success("Um link de redefinição de senha foi enviado para o seu e-mail!");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-card rounded-2xl shadow-2xl max-w-md w-full p-6" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-semibold mb-1">Recuperação de senha</h3>
        <p className="text-sm text-muted-foreground mb-4">
          Informe seu e-mail e enviaremos um link para criar uma nova senha.
        </p>
        <form onSubmit={submit} className="space-y-3">
          <Field label="E-mail" required>
            <input
              type="email"
              className={inputCls}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoFocus
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm rounded-md border hover:bg-muted"
            >
              Voltar ao login
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-sm rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
            >
              {busy ? "Enviando..." : "Enviar link"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function SignUpForm({ onDone }: { onDone: () => void }) {
  const [perfil, setPerfil] = useState<"solicitante" | "comprador" | "aprovador" | "auditor">("solicitante");
  const [f, setF] = useState({ full_name: "", cpf: "", phone: "", email: "", password: "" });
  const [types, setTypes] = useState<string[]>([]);
  const [departments, setDepartments] = useState<string[]>([]);
  const [deptFilter, setDeptFilter] = useState("");
  const [busy, setBusy] = useState(false);

  const toggle = (id: string) =>
    setTypes((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]));

  const toggleDept = (d: string) =>
    setDepartments((p) => (p.includes(d) ? p.filter((x) => x !== d) : [...p, d]));

  const filteredDepts = deptFilter
    ? DEPARTAMENTOS_APOLLO.filter((d) => d.toLowerCase().includes(deptFilter.toLowerCase()))
    : DEPARTAMENTOS_APOLLO;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (perfil === "comprador" && types.length === 0) {
      return toast.error("Selecione ao menos um tipo de checklist.");
    }
    if (perfil === "aprovador" && departments.length === 0) {
      return toast.error("Selecione ao menos um departamento de alçada.");
    }
    if (!isStrongPassword(f.password)) {
      return toast.error("A senha deve conter no mínimo 8 caracteres, incluindo letras, números e símbolos.");
    }
    setBusy(true);
    const checklistTypes =
      perfil === "solicitante" ? ["solicitante"]
        : perfil === "aprovador" ? ["aprovador"]
        : perfil === "auditor" ? ["auditor"]
        : types;
    try {
      await registerBuyerApplicant({
        data: {
          full_name: f.full_name,
          cpf: f.cpf,
          phone: f.phone,
          email: f.email,
          password: f.password,
          checklist_types: checklistTypes,
          requested_departments: perfil === "aprovador" ? departments : [],
        },
      });
    } catch (err) {
      setBusy(false);
      const msg = err instanceof Error ? err.message : String(err);
      if (/already registered|already exists|exists|já cadastrado/i.test(msg)) {
        return toast.error("Este e-mail já possui cadastro. Tente entrar ou use 'Esqueci minha senha'.");
      }
      if (/weak|senha fraca/i.test(msg)) {
        return toast.error("A senha deve conter no mínimo 8 caracteres, incluindo letras, números e símbolos.");
      }
      return toast.error(translateError(err, "Falha ao enviar solicitação. Tente novamente em instantes."));
    }
    setBusy(false);
    toast.success("Solicitação enviada! Aguarde a aprovação do proprietário para acessar a plataforma.", { duration: 6000 });
    onDone();
  };


  return (
    <form onSubmit={submit} className="grid gap-4">
      <Field label="Perfil pretendido" required>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {([
            { id: "solicitante", label: "Solicitante", desc: "Solicito compras para necessidades da minha área." },
            { id: "comprador", label: "Comprador", desc: "Atuo na operação de cotação e fechamento de compras." },
            { id: "aprovador", label: "Aprovador", desc: "Aprovo cotações dentro da minha alçada e departamentos." },
            { id: "auditor", label: "Auditor", desc: "Audita o processo, buscando conformidade." },
          ] as const).map((p) => (
            <label
              key={p.id}
              className={`flex flex-col gap-1 rounded-md border p-3 cursor-pointer transition ${perfil === p.id ? "border-primary bg-accent" : "hover:bg-muted/40"}`}
            >
              <div className="flex items-center gap-2">
                <input type="radio" name="perfil" checked={perfil === p.id} onChange={() => setPerfil(p.id)} className="accent-primary" />
                <span className="text-sm font-semibold">{p.label}</span>
              </div>
              <span className="text-xs text-muted-foreground">{p.desc}</span>
            </label>
          ))}
        </div>
      </Field>

      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Nome completo" required>
          <input className={inputCls} value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} required />
        </Field>
        <Field label="CPF" required>
          <input className={inputCls} value={f.cpf} onChange={(e) => setF({ ...f, cpf: e.target.value })} required />
        </Field>
        <Field label="Telefone" required>
          <input className={inputCls} value={f.phone} onChange={(e) => setF({ ...f, phone: maskPhone(e.target.value) })} required />
        </Field>
        <Field label="E-mail corporativo" required>
          <input type="email" className={inputCls} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
        </Field>
      </div>
      <Field label="Senha" required>
        <input type="password" className={inputCls} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required minLength={8} />
        {(() => {
          const c = passwordChecks(f.password);
          const Item = ({ ok, text }: { ok: boolean; text: string }) => (
            <li className={`flex items-center gap-1.5 ${ok ? "text-emerald-600" : "text-muted-foreground"}`}>
              <span>{ok ? "✓" : "○"}</span>{text}
            </li>
          );
          return (
            <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
              <Item ok={c.length} text="Mínimo 8 caracteres" />
              <Item ok={c.letter} text="Uma letra (a-z / A-Z)" />
              <Item ok={c.number} text="Um número (0-9)" />
              <Item ok={c.symbol} text="Um símbolo (@, #, $…)" />
            </ul>
          );
        })()}
        <p className="mt-1 text-[11px] text-muted-foreground">
          A senha deve conter no mínimo 8 caracteres, incluindo letras, números e símbolos.
        </p>
      </Field>

      {perfil === "comprador" && (
        <Field label="Tipos de checklist que vai atender" required>
          <div className="grid sm:grid-cols-2 gap-2 max-w-xl mx-auto">
            {CHECKLISTS.map((c) => (
              <label key={c.id} className={`flex items-center gap-2 rounded-md border p-3 cursor-pointer transition ${types.includes(c.id) ? "border-primary bg-accent" : "hover:bg-muted/40"}`}>
                <input type="checkbox" checked={types.includes(c.id)} onChange={() => toggle(c.id)} className="accent-primary" />
                <span className="text-sm">{c.label}</span>
              </label>
            ))}
          </div>
        </Field>
      )}

      {perfil === "aprovador" && (
        <div className="rounded-lg border-2 border-cyan-200 bg-cyan-50/50 p-3 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-cyan-800">
            Departamentos de alçada pretendidos
          </div>
          <p className="text-[11px] text-muted-foreground">
            Selecione os departamentos em que deseja aprovar cotações. O <strong>teto de alçada</strong> (valor máximo) será definido pelo Proprietário/Administrador no Painel Admin ao aprovar seu cadastro.
          </p>
          <div>
            <span className="text-xs font-medium text-muted-foreground">
              Departamentos vinculados ({departments.length} selecionado{departments.length === 1 ? "" : "s"})
            </span>
            <input
              type="text"
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              placeholder="Filtrar departamentos…"
              className={inputCls + " mt-1"}
            />
            <div className="mt-2 max-h-48 overflow-y-auto rounded-md border bg-background p-2 space-y-1">
              {filteredDepts.slice(0, 200).map((d) => (
                <label key={d} className="flex items-center gap-2 text-xs hover:bg-muted/60 rounded px-1 py-0.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={departments.includes(d)}
                    onChange={() => toggleDept(d)}
                  />
                  <span className="truncate">{d}</span>
                </label>
              ))}
              {filteredDepts.length > 200 && (
                <p className="text-[10px] text-muted-foreground p-1">Refine a busca para ver mais resultados.</p>
              )}
            </div>
          </div>
        </div>
      )}


      <button
        type="submit"
        disabled={busy || !isStrongPassword(f.password)}
        className="w-full inline-flex items-center justify-center rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
      >
        {busy ? "Enviando..." : "Enviar solicitação de cadastro"}
      </button>
    </form>
  );

}

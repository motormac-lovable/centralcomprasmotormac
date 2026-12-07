import { useEffect, useState } from "react";
import { Mail } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { getEmailSettings, saveEmailSettings, sendTestEmail } from "@/lib/email-settings.functions";
import { translateError } from "@/lib/error-messages";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

export function EmailSettingsBlock() {
  const load = useServerFn(getEmailSettings);
  const save = useServerFn(saveEmailSettings);
  const [mode, setMode] = useState<"gmail" | "manual">("gmail");
  const [host, setHost] = useState("");
  const [port, setPort] = useState("587");
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [hasPassword, setHasPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const sendTest = useServerFn(sendTestEmail);
  const [testOpen, setTestOpen] = useState(false);
  const [testTo, setTestTo] = useState("");
  const [testing, setTesting] = useState(false);

  const onTest = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(testTo.trim())) { toast.error("Informe um e-mail válido."); return; }
    setTesting(true);
    try {
      const r = await sendTest({ data: { to: testTo.trim() } });
      if (r.ok) { toast.success(`E-mail de teste enviado para ${testTo.trim()}.`); setTestOpen(false); }
      else toast.error(r.error);
    } catch (e) {
      toast.error(translateError(e, "Não foi possível enviar o e-mail de teste."));
    } finally { setTesting(false); }
  };

  useEffect(() => {
    load().then((s) => {
      setMode(s.mode);
      setHost(s.smtp_host);
      if (s.smtp_port) setPort(String(s.smtp_port));
      setUser(s.smtp_user);
      setHasPassword(s.has_password);
    }).catch((e) => toast.error(translateError(e, "Não foi possível carregar a configuração de e-mails.")));
  }, []);

  const onSave = async () => {
    setBusy(true);
    try {
      if (mode === "gmail") await save({ data: { mode } });
      else {
        const p = Number(port);
        if (!host.trim() || !user.trim() || !Number.isInteger(p) || p < 1 || p > 65535) throw new Error("Preencha host, porta válida e usuário.");
        if (!password && !hasPassword) throw new Error("Informe a senha do servidor de e-mail.");
        await save({ data: { mode, smtp_host: host.trim(), smtp_port: p, smtp_user: user.trim(), smtp_password: password || undefined } });
        if (password) setHasPassword(true);
        setPassword("");
      }
      toast.success("Configuração de e-mails salva.");
    } catch (e) {
      toast.error(translateError(e, "Não foi possível salvar a configuração de e-mails."));
    } finally { setBusy(false); }
  };

  const field = "w-full rounded-md border bg-background px-3 py-2 text-sm";
  return (
    <section className="mb-6 rounded-2xl border bg-card shadow-sm p-5">
      <div className="flex items-center gap-2 mb-1">
        <Mail className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-semibold">Configuração de disparo de e-mails</h2>
      </div>
      <p className="text-sm text-muted-foreground mb-4">Define por onde a plataforma envia todas as notificações por e-mail.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Método de disparo</span>
          <select aria-label="Método de disparo" className={field} value={mode} onChange={(e) => setMode(e.target.value as "gmail" | "manual")}>
            <option value="gmail">Gmail</option>
            <option value="manual">Manual</option>
          </select>
        </label>
        {mode === "manual" && (
          <>
            <label className="grid gap-1 text-sm"><span className="font-medium">Host</span>
              <input className={field} value={host} onChange={(e) => setHost(e.target.value)} placeholder="smtp.empresa.com.br" /></label>
            <label className="grid gap-1 text-sm"><span className="font-medium">Porta</span>
              <input className={field} inputMode="numeric" value={port} onChange={(e) => setPort(e.target.value.replace(/\D/g, ""))} placeholder="587" /></label>
            <label className="grid gap-1 text-sm"><span className="font-medium">Usuário</span>
              <input className={field} value={user} onChange={(e) => setUser(e.target.value)} autoComplete="off" placeholder="compras@empresa.com.br" /></label>
            <label className="grid gap-1 text-sm sm:col-span-2"><span className="font-medium">Senha</span>
              <input className={field} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password"
                placeholder={hasPassword ? "•••••••• (salva — deixe em branco para manter)" : "Senha do servidor"} /></label>
          </>
        )}
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={() => setTestOpen(true)} className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-muted">
          Teste
        </button>
        <button type="button" onClick={onSave} disabled={busy} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60">
          {busy ? "Salvando..." : "Salvar configuração"}
        </button>
      </div>
      <Dialog open={testOpen} onOpenChange={setTestOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enviar e-mail de teste</DialogTitle>
            <DialogDescription>Usa a configuração salva. Salve antes se tiver alterado algum campo.</DialogDescription>
          </DialogHeader>
          <label className="grid gap-1 text-sm"><span className="font-medium">Enviar para</span>
            <input className={field} type="email" value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="nome@motormac.com.br"
              onKeyDown={(e) => { if (e.key === "Enter") onTest(); }} autoFocus /></label>
          <DialogFooter>
            <button type="button" onClick={() => setTestOpen(false)} className="rounded-md border px-4 py-2 text-sm">Cancelar</button>
            <button type="button" onClick={onTest} disabled={testing} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60">
              {testing ? "Enviando..." : "Enviar teste"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

// Transporte central de e-mails: escolhe Gmail (conector) ou servidor SMTP manual
// conforme a configuração salva na tela Admin (public.email_settings).
const GMAIL_SEND_URL = "https://connector-gateway.lovable.dev/google_mail/gmail/v1/users/me/messages/send";

export type EmailMode = "gmail" | "manual";
export type EmailSettings = {
  mode: EmailMode;
  smtp_host: string | null;
  smtp_port: number | null;
  smtp_user: string | null;
  smtp_password: string | null;
};

export async function loadEmailSettings(): Promise<EmailSettings> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await (supabaseAdmin as any)
    .from("email_settings")
    .select("mode, smtp_host, smtp_port, smtp_user, smtp_password")
    .eq("id", true)
    .maybeSingle();
  return {
    mode: data?.mode === "manual" ? "manual" : "gmail",
    smtp_host: data?.smtp_host ?? null,
    smtp_port: data?.smtp_port ?? null,
    smtp_user: data?.smtp_user ?? null,
    smtp_password: data?.smtp_password ?? null,
  };
}

/** Credenciais disponíveis para o método configurado. */
export async function mailReady(): Promise<boolean> {
  const s = await loadEmailSettings();
  if (s.mode === "manual") return !!(s.smtp_host && s.smtp_port && s.smtp_user && s.smtp_password);
  return !!(process.env.LOVABLE_API_KEY && (process.env.GOOGLE_MAIL_API_KEY_1 || process.env.GOOGLE_MAIL_API_KEY));
}

function decodeB64Url(raw: string): Buffer {
  const b64 = raw.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(b64 + "=".repeat((4 - (b64.length % 4)) % 4), "base64");
}

/** Lê os destinatários (To/Cc/Bcc) e remove Bcc do cabeçalho; troca o remetente pelo usuário SMTP. */
export function prepareRawForSmtp(message: string, from: string): { message: string; to: string[] } {
  const sep = message.search(/\r?\n\r?\n/);
  const head = sep >= 0 ? message.slice(0, sep) : message;
  const body = sep >= 0 ? message.slice(sep) : "";
  // desdobra cabeçalhos multi-linha
  const lines = head.split(/\r?\n/).reduce<string[]>((acc, l) => {
    if (/^[ \t]/.test(l) && acc.length) acc[acc.length - 1] += l; else acc.push(l);
    return acc;
  }, []);
  const to: string[] = [];
  const out: string[] = [];
  for (const l of lines) {
    const m = /^(to|cc|bcc):\s*(.*)$/i.exec(l);
    if (m) {
      for (const e of m[2].match(/[^\s<>,;"]+@[^\s<>,;"]+/g) ?? []) to.push(e.toLowerCase());
      if (m[1].toLowerCase() === "bcc") continue;
    }
    const f = /^from:\s*(.*)$/i.exec(l);
    if (f) {
      const name = /^(.*?)\s*<[^>]+>/.exec(f[1])?.[1]?.trim();
      out.push(name ? `From: ${name} <${from}>` : `From: ${from}`);
      continue;
    }
    out.push(l);
  }
  return { message: out.join("\r\n") + body, to: [...new Set(to)] };
}

/**
 * Envia uma mensagem RFC 2822 já codificada em base64url (formato do Gmail).
 * Retorna um Response para manter o tratamento de erro dos chamadores.
 */
export async function sendRawEmail(raw: string): Promise<Response> {
  const s = await loadEmailSettings();
  if (s.mode === "manual") {
    if (!s.smtp_host || !s.smtp_port || !s.smtp_user || !s.smtp_password) {
      return new Response("Configuração de e-mail manual incompleta.", { status: 500 });
    }
    try {
      const nodemailer = (await import("nodemailer")).default;
      const transport = nodemailer.createTransport({
        host: s.smtp_host,
        port: s.smtp_port,
        secure: s.smtp_port === 465,
        auth: { user: s.smtp_user, pass: s.smtp_password },
      });
      const from = s.smtp_user.includes("@") ? s.smtp_user : `${s.smtp_user}@${s.smtp_host.replace(/^(smtp|mail)\./i, "")}`;
      const prepared = prepareRawForSmtp(decodeB64Url(raw).toString("utf-8"), from);
      if (!prepared.to.length) return new Response("Mensagem sem destinatário.", { status: 400 });
      await transport.sendMail({ envelope: { from, to: prepared.to }, raw: prepared.message });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    } catch (e) {
      console.error("[email] Falha SMTP manual", e);
      return new Response(`Falha no servidor de e-mail: ${(e as Error)?.message ?? e}`, { status: 502 });
    }
  }
  const lovableKey = process.env.LOVABLE_API_KEY;
  const gmailKey = process.env.GOOGLE_MAIL_API_KEY_1 || process.env.GOOGLE_MAIL_API_KEY;
  if (!lovableKey || !gmailKey) return new Response("Credenciais do Gmail ausentes.", { status: 500 });
  return fetch(GMAIL_SEND_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": gmailKey, "Content-Type": "application/json" },
    body: JSON.stringify({ raw }),
  });
}

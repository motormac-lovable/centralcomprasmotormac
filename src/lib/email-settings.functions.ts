import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertAdmin(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { isOwnerEmail } = await import("@/lib/owner-emails");
  const { data: roles } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", userId);
  const { data: prof } = await supabaseAdmin.from("profiles").select("email").eq("id", userId).maybeSingle();
  const ok = (roles ?? []).some((r: any) => r.role === "owner" || r.role === "admin") || isOwnerEmail(prof?.email ?? "");
  if (!ok) throw new Error("Somente Administradores ou o Proprietário podem alterar a configuração de e-mails.");
  return supabaseAdmin;
}

export const getEmailSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    const { loadEmailSettings } = await import("@/lib/mail-transport.server");
    const s = await loadEmailSettings();
    return { mode: s.mode, smtp_host: s.smtp_host ?? "", smtp_port: s.smtp_port, smtp_user: s.smtp_user ?? "", has_password: !!s.smtp_password };
  });

const saveSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("gmail") }),
  z.object({
    mode: z.literal("manual"),
    smtp_host: z.string().trim().min(1, "Informe o host.").max(255),
    smtp_port: z.number().int().min(1).max(65535),
    smtp_user: z.string().trim().min(1, "Informe o usuário.").max(255),
    smtp_password: z.string().max(500).optional(),
  }),
]);

export const saveEmailSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => saveSchema.parse(d))
  .handler(async ({ data, context }) => {
    const admin = await assertAdmin(context.userId);
    const patch: Record<string, unknown> = { mode: data.mode, updated_at: new Date().toISOString(), updated_by: context.userId };
    if (data.mode === "manual") {
      patch.smtp_host = data.smtp_host;
      patch.smtp_port = data.smtp_port;
      patch.smtp_user = data.smtp_user;
      if (data.smtp_password) patch.smtp_password = data.smtp_password;
      else {
        const { data: cur } = await (admin as any).from("email_settings").select("smtp_password").eq("id", true).maybeSingle();
        if (!cur?.smtp_password) throw new Error("Informe a senha do servidor de e-mail.");
      }
    }
    const { error } = await (admin as any).from("email_settings").upsert({ id: true, ...patch });
    if (error) throw new Error("Não foi possível salvar a configuração de e-mails.");
    return { ok: true };
  });

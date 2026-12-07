import type { Database } from "@/integrations/supabase/types";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dadosContrato, DIRETORIA_EMAIL } from "./contratos";
import { translateError } from "./error-messages";

type Card = Database["public"]["Tables"]["kanban_cards"]["Row"];
const b64 = (value: string) => btoa(Array.from(new TextEncoder().encode(value), (b) => String.fromCharCode(b)).join(""));
export async function notificarContrato(admin: SupabaseClient<Database>, card: Card, action: string): Promise<string | null> {
  try {
    const key = process.env["LOVABLE_API_KEY"];
    const gmail = process.env["GOOGLE_MAIL_API_KEY_1"] || process.env["GOOGLE_MAIL_API_KEY"];
    if (!key || !gmail) return "Contrato salvo, mas as credenciais de e-mail não estão configuradas.";
    const recipients = new Set<string>();
    if (action === "enviar") recipients.add(DIRETORIA_EMAIL);
    else {
      if (card.requester_email) recipients.add(card.requester_email);
      if (card.requester_id) {
        const { data: p } = await admin.from("profiles").select("email").eq("id", card.requester_id).maybeSingle();
        if (!card.requester_email && p?.email) recipients.add(p.email);
      }
      if (card.assigned_to) {
        const { data: p } = await admin.from("profiles").select("email").eq("id", card.assigned_to).maybeSingle();
        if (p?.email) recipients.add(p.email);
      }
      if (card.buyer_name) {
        const { data: ps } = await admin.from("profiles").select("email").ilike("full_name", card.buyer_name).eq("is_active", true).eq("is_deleted", false);
        for (const p of ps ?? []) if (p.email) recipients.add(p.email);
      }
    }
    const valid = Array.from(recipients).map((e) => e.trim().toLowerCase()).filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
    if (!valid.length) return "Contrato salvo, mas não há e-mail válido para a notificação.";
    const d = (card.data ?? {}) as Record<string, unknown>;
    const authority = d.contrato_decisao_autoridade === "Desenvolvedor" ? "pelo Desenvolvedor" : "pela Diretoria";
    const status = action === "enviar" ? "aguardando Aprovação da Diretoria" : action === "aprovar" ? `aprovado ${authority}` : `rejeitado ${authority}`;
    const subject = `Contrato #${card.codigo_unico ?? card.id} ${status}`;
    const body = [subject, "", ...dadosContrato({ ...d, nome: card.requester_name ?? d.nome, email: card.requester_email ?? d.email, empresa: card.empresa ?? d.empresa, unidade: card.unidade ?? d.unidade }).map(([k, v]) => `${k}: ${v}`),
      ...(action === "rejeitar" ? ["", `Justificativa: ${String(d.contrato_rejeicao_motivo ?? "")}`] : []),
      "", "Central de Compras Motormac", "https://centralcomprasmotormac.lovable.app/aprovacoes"].join("\r\n");
    await Promise.all(Array.from(new Set(valid)).map(async (to) => {
      const message = [`From: Central de Compras Motormac <centraldecomprasmotormac@gmail.com>`, `To: ${to}`, `Subject: =?UTF-8?B?${b64(subject)}?=`, "MIME-Version: 1.0", 'Content-Type: text/plain; charset="UTF-8"', "Content-Transfer-Encoding: base64", "", b64(body)].join("\r\n");
      const response = await fetch("https://connector-gateway.lovable.dev/google_mail/gmail/v1/users/me/messages/send", {
        method: "POST", headers: { Authorization: `Bearer ${key}`, "X-Connection-Api-Key": gmail, "Content-Type": "application/json" },
        body: JSON.stringify({ raw: b64(message).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") }),
      });
      if (!response.ok) {
        console.error("[contratos] Falha de notificação", response.status, await response.text());
        throw new Error(`Não foi possível enviar a notificação do contrato (código ${response.status}).`);
      }
    }));
    return null;
  } catch (error) { return translateError(error, "Contrato salvo, mas não foi possível enviar todas as notificações."); }
}
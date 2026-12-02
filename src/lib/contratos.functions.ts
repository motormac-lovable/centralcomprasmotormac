import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { translateError } from "./error-messages";

export const executarAcaoContrato = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ cardId: z.string().uuid(), action: z.enum(["enviar", "aprovar", "rejeitar", "apollo"]), motivo: z.string().default("") }).parse(input))
  .handler(async ({ data, context }) => {
    // The dedicated RPC verifies active caller, buyer/director authority and locks the row.
    const { data: card, error } = await context.supabase.rpc("contract_director_action", { _card_id: data.cardId, _action: data.action, _motivo: data.motivo });
    if (error) throw new Error(translateError(error, "Não foi possível atualizar o contrato."));
    if (!card) throw new Error("Contrato não encontrado.");
    let aviso: string | null = null;
    if (data.action !== "apollo") {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { notificarContrato } = await import("./contratos-email.server");
      aviso = await notificarContrato(supabaseAdmin, card, data.action);
    }
    return { card, aviso };
  });
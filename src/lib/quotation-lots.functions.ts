import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { translateError } from "@/lib/error-messages";
export const criarLoteCotacao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) =>
    z
      .object({
        parentId: z.string().uuid(),
        indices: z.array(z.number().int().nonnegative()).min(1),
      })
      .parse(v),
  )
  .handler(async ({ data, context }) => {
    const { data: card, error } = await context.supabase.rpc("create_quotation_lot", {
      _parent_id: data.parentId,
      _indices: data.indices,
    });
    if (error) throw new Error(translateError(error, "Não foi possível criar o lote."));
    if (!card) throw new Error("Lote não encontrado.");
    return card;
  });

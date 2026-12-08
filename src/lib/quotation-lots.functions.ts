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
export const enviarLoteAprovacao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => z.object({ childId: z.string().uuid() }).parse(v))
  .handler(async ({ data, context }) => {
    const { data: card, error } = await context.supabase.rpc("submit_quotation_lot", {
      _child_id: data.childId,
    });
    if (error)
      throw new Error(translateError(error, "Não foi possível enviar o lote para aprovação."));
    if (!card) throw new Error("Lote não encontrado.");
    return card;
  });

/** The database wrapper calls the unchanged official approval RPC for each lot. */
export const aprovarLoteCotacao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) =>
    z
      .object({
        childId: z.string().uuid(),
        supplierId: z.string().min(1),
        justificativa: z.string(),
      })
      .parse(v),
  )
  .handler(async ({ data, context }) => {
    const { data: approved, error } = await context.supabase.rpc("decide_quotation_lot", {
      _child_id: data.childId,
      _action: "aprovar",
      _supplier_id: data.supplierId,
      _justificativa: data.justificativa,
    });
    if (error) throw new Error(translateError(error, "Não foi possível aprovar o lote."));
    if (!approved || approved.status !== "pedidos_gerados")
      throw new Error("O lote não retornou um pedido aprovado.");
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { emitirPedidoCompra } = await import("@/lib/purchase-order.server");
      return { pedido: await emitirPedidoCompra(supabaseAdmin as never, approved.id), aviso: null };
    } catch (e) {
      return {
        pedido: null,
        aviso: translateError(
          e,
          "Lote aprovado, mas o Pedido de Compra não foi emitido. Tente novamente no Kanban.",
        ),
      };
    }
  });

export const descartarLoteCotacao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) =>
    z.object({ childId: z.string().uuid(), motivo: z.string().trim().min(1) }).parse(v),
  )
  .handler(async ({ data, context }) => {
    const { data: card, error } = await context.supabase.rpc("discard_quotation_lot", {
      _child_id: data.childId,
      _motivo: data.motivo,
    });
    if (error) throw new Error(translateError(error, "Não foi possível descartar o rascunho."));
    return card;
  });

import { formulariosInativosAqui, MSG_FORMULARIO_INATIVO } from "./request-host";
import { temRateio } from "./rateio";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { getDataProvider } from "@/services/data/provider";
import type { SolicitacaoCreateDTO } from "@/services/data/types";
import { loadSectoralFlags, rotaSetorial } from "@/lib/sectoral";
import { getCompradoraByCodigo, MATERIAL_BUYERS } from "@/lib/apollo-buyers";
import { loadMaterialBuyerOverrides } from "@/lib/material-buyers";
import { isCentroCustoValido } from "@/lib/centros-de-custo";



type Kind = Database["public"]["Enums"]["card_kind"];
export type Status = Database["public"]["Enums"]["card_status"];

export const STATUS_COLUMNS: { id: Status; label: string; tone: string; bg: string }[] = [
  { id: "solicitacoes_abertas",  label: "Solicitações abertas",   tone: "oklch(0.55 0.18 250)", bg: "transparent" },
  { id: "em_cotacao",            label: "Em cotação",             tone: "oklch(0.75 0.16 85)",  bg: "transparent" },
  { id: "aguardando_aprovacao",  label: "Aguardando Aprovação",   tone: "oklch(0.6 0.18 280)",  bg: "transparent" },
  { id: "cotacoes_rejeitadas",   label: "Cotações Rejeitadas",    tone: "oklch(0.6 0.24 27)",   bg: "color-mix(in oklab, oklch(0.6 0.24 27) 6%, transparent)" },
  { id: "pedidos_gerados",       label: "Pedidos gerados",        tone: "oklch(0.6 0.18 150)",  bg: "color-mix(in oklab, oklch(0.6 0.18 150) 6%, transparent)" },
];

export const KIND_LABEL: Record<Kind, string> = {
  compras: "Compra de Peças",
  contratos: "Contratos",
  frete: "Frete",
  materiais: "Materiais e Serviços",
};

export type Observation = { at: string; author: string; text: string };
export type Supplier = {
  id: string;
  fornecedor: string;
  valor: string;
  prazo: string;
  condicao: string;
  chosen: boolean;
  cnpj?: string;
  email?: string;
  telefone?: string;
  observacao?: string;
  /** Frete já incluído em valor (total do pedido). */
  frete?: string;
};

export type Attachment = { name: string; path: string; size: number; uploaded_at: string };

export function daysSince(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
}

/** SLA tag for "Solicitações abertas" — based on created_at. */
export function openSlaTag(createdAt: string): { label: string; bg: string; fg: string } {
  const d = daysSince(createdAt);
  if (d >= 7) return { label: "Em atraso", bg: "oklch(0.6 0.24 27)", fg: "white" };
  if (d >= 4) return { label: "Início Imediato", bg: "oklch(0.75 0.16 65)", fg: "#1a1a1a" };
  return { label: "Aguardando início", bg: "oklch(0.55 0.18 250)", fg: "white" };
}

/** SLA tag for "Aguardando Aprovação" — based on status_changed_at. */
export function approvalSlaTag(statusChangedAt: string): { label: string; bg: string; fg: string } {
  const d = daysSince(statusChangedAt);
  if (d > 20) return { label: "Compra declinada", bg: "oklch(0.6 0.24 27)", fg: "white" };
  if (d >= 5) return { label: "Aprovação Pendente", bg: "oklch(0.7 0.18 60)", fg: "#1a1a1a" };
  return { label: "Aguardando Aprovação", bg: "oklch(0.55 0.18 250)", fg: "white" };
}

export async function createCard(input: {
  kind: Kind;
  title: string;
  summary: string;
  requester_name?: string;
  requester_email?: string;
  unidade?: string;
  empresa?: string;
  status?: Status;
  data: Record<string, unknown>;
}) {
  if (formulariosInativosAqui()) throw new Error(MSG_FORMULARIO_INATIVO);
  // Apenas abertura de solicitações; transições e aprovação permanecem independentes.
  if (!temRateio(input.data, input.kind) && !isCentroCustoValido(input.data.centro_custo_codigo, input.data.centro_custo_descricao)) {
    throw new Error("Selecione um Centro de Custo válido");
  }
  // Regra de atribuição inicial do Comprador conforme a origem do formulário.
  let buyer_name: string | null = null;
  let buyer_source: "materiais_apollo" | "rodizio_contratos" | "setorial" | null = null;
  let assigned_to: string | null = null;

  if (input.kind === "materiais") {
    await loadMaterialBuyerOverrides().catch(() => undefined);
    const itens = Array.isArray((input.data as { itens?: unknown }).itens)
      ? ((input.data as { itens: Array<{ codigo?: string }> }).itens)
      : [];
    // Compra Setorial: o próprio Comprador Setorial conduz quando todos os itens estão autorizados.
    const { data: s } = await supabase.auth.getSession();
    const uid = s?.session?.user?.id;
    if (uid) {
      const { data: rs } = await supabase.from("user_roles").select("role").eq("user_id", uid);
      const setorial = (rs ?? []).some((r) => r.role === "comprador_setorial");
      if (setorial) {
        const autorizados = await loadSectoralFlags().catch(() => new Set<string>());
        if (rotaSetorial(true, itens.map((i) => i?.codigo), autorizados)) {
          const { data: prof } = await supabase.from("profiles").select("full_name,email").eq("id", uid).maybeSingle();
          buyer_name = prof?.full_name || prof?.email || s?.session?.user?.email || "Comprador Setorial";
          buyer_source = "setorial";
          input.data = { ...input.data, tipo_fluxo: "setorial" };
          assigned_to = uid;
        }
      }
    }
    if (!buyer_name) for (const it of itens) {
      const b = getCompradoraByCodigo(it?.codigo);
      if (b) { buyer_name = b; buyer_source = "materiais_apollo"; break; }
    }
  } else if (input.kind === "contratos") {
    try {
      const api = await getDataProvider();
      const assigned = await api.solicitacoes.assignRotationBuyer(MATERIAL_BUYERS);
      if (assigned) {
        buyer_name = assigned;
        buyer_source = "rodizio_contratos";
      }
    } catch { /* fallback silencioso: card sem comprador */ }
  }

  // "compras" (peças) e "frete" iniciam sem comprador.

  const initialObs: Array<{ at: string; author: string; text: string }> = [];
  if (buyer_name) {
    const at = new Date().toISOString();
    initialObs.push({
      at,
      author: "Sistema",
      text: buyer_source === "setorial"
        ? `👤 Compra Setorial atribuída automaticamente ao solicitante ${buyer_name} (todos os materiais autorizados).`
        : buyer_source === "rodizio_contratos"
        ? `👤 Campo Comprador atribuído automaticamente a ${buyer_name} pelo revezamento cíclico de contratos.`
        : `👤 Campo Comprador atribuído automaticamente a ${buyer_name} conforme mapeamento da base "Listas Materiais Apollo".`,
    });
  }

  // Sempre grava o requester_id (auth.uid) para que o Histórico do Solicitante
  // funcione mesmo quando o e-mail digitado no formulário difere do e-mail
  // de autenticação (comum em envios via mobile).
  // getSession() lê a sessão local (sem round-trip de rede) — envio mais rápido.
  const { data: sessionData } = await supabase.auth.getSession();
  const requester_id = sessionData?.session?.user?.id ?? null;

  const insertPayload: Record<string, unknown> = {
    ...input,
    data: input.data as never,
    buyer_name,
    buyer_assigned_at: buyer_name ? new Date().toISOString() : null,
    requester_id,
    ...(assigned_to ? { assigned_to } : {}),
  };
  if (initialObs.length) insertPayload.observations = initialObs as never;

  const api = await getDataProvider();
  await api.solicitacoes.create(insertPayload as unknown as SolicitacaoCreateDTO);
  return { ok: true as const, buyer_name };
}



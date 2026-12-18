import { createElement, useEffect, useId } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import {
  shouldNotifyChat, avisoMensagem, notificacaoMensagem, avisoMovimentacao,
  TOAST_APROVACAO_PENDENTE, TOAST_MUDANCA_STATUS, TOAST_DURATION_MS, NOTIFICACAO_TITULO, NOTIFICACAO_ICONE,
} from "@/lib/chat-notify";
import { getOpenChat, markCardRead, refreshUnread, resetUnread } from "@/lib/unread-messages";
import { showBrowserNotification } from "@/hooks/useBrowserNotifications";

const recent = (iso?: string | null) => !!iso && Date.now() - new Date(iso).getTime() < 60_000;
const ESPERA_PEDIDO_MS = 12_000;

type Aviso = { id: string; titulo: string; corpo?: string; nativo: string; acao: string; abrir: () => void };

/**
 * Avisos em tempo real (pt-BR): no canto da tela com a guia ativa; notificação do navegador
 * com a guia em segundo plano e permissão concedida. Também mantém o contador de não lidas.
 */
export function useToastNotifications() {
  const { user, fullName, isApprover, isOwner, isAdmin, isBuyer, approverDepartments } = useAuth();
  const navigate = useNavigate();
  const channelId = useId();
  const uid = user?.id;
  const buyerOnly = isBuyer && !isAdmin && !isOwner;

  useEffect(() => {
    if (!uid) { resetUnread(); return; }
    const scope = { buyerOnly, fullName };
    const lastStatus = new Map<string, string>();
    const aguardandoPedido = new Map<string, ReturnType<typeof setTimeout>>();
    void refreshUnread(scope);

    const avisar = (a: Aviso) => {
      const hidden = typeof document !== "undefined" && document.hidden;
      if (hidden && showBrowserNotification(NOTIFICACAO_TITULO, a.nativo, a.id, a.abrir)) return;
      toast(a.titulo, {
        id: a.id,
        ...(a.corpo ? { description: a.corpo } : {}),
        duration: TOAST_DURATION_MS,
        closeButton: true,
        icon: createElement("img", { src: NOTIFICACAO_ICONE, alt: "", className: "h-5 w-5 rounded-sm" }),
        action: { label: a.acao, onClick: a.abrir },
      });
    };
    const abrirSolicitacoes = (aprovacao: boolean) => () => {
      void navigate({ to: aprovacao ? "/aprovacoes" : isBuyer || isAdmin || isOwner ? "/kanban" : "/minhas-solicitacoes" });
    };

    const ch = supabase
      .channel(`toast-notify-${uid}-${channelId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "card_messages" }, async (p) => {
        const m = p.new as { card_id: string; sender_id: string; sender_name: string; body: string };
        if (!m?.card_id || m.sender_id === uid) return;
        void refreshUnread(scope);
        if (getOpenChat() === m.card_id && !document.hidden) return;
        const { data: card } = await supabase
          .from("kanban_cards").select("codigo_unico, requester_id, assigned_to, buyer_name").eq("id", m.card_id).maybeSingle();
        const me = { id: uid, name: fullName };
        if (!card || !shouldNotifyChat({ id: m.sender_id, name: m.sender_name }, me, card)) return;
        const texto = avisoMensagem(card.codigo_unico, m.sender_name, m.body ?? "");
        avisar({
          id: `msg-${m.card_id}`, titulo: texto.titulo, corpo: texto.corpo,
          nativo: notificacaoMensagem(m.sender_name, me, card), acao: "Ver mensagem",
          abrir: () => {
            void markCardRead(m.card_id, uid);
            void navigate({ to: "/mensagens", search: { solicitacaoId: m.card_id } });
          },
        });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "kanban_cards" }, (p) => {
        if (p.eventType === "DELETE") return;
        const c = p.new as {
          id: string; kind: string; codigo_unico: string | null; status: string; status_changed_at: string;
          requester_id: string | null; assigned_to: string | null; buyer_name: string | null;
          data: { departamento?: string; pedido_compra?: { numero?: string } | null } | null;
        };
        const prev = lastStatus.get(c.id);
        lastStatus.set(c.id, c.status);
        const envolvido = c.requester_id === uid || c.assigned_to === uid
          || (!!fullName && c.buyer_name?.trim().toLowerCase() === fullName.trim().toLowerCase());
        const numero = c.data?.pedido_compra?.numero ?? null;
        const pedidoGerado = (n: string | null) => {
          const t = aguardandoPedido.get(c.id);
          if (t) clearTimeout(t);
          aguardandoPedido.delete(c.id);
          const a = avisoMovimentacao("pedidos_gerados", c.codigo_unico, n);
          if (a) avisar({ id: `status-${c.id}`, titulo: a.titulo, corpo: a.corpo, nativo: a.corpo, acao: "Ver solicitação", abrir: abrirSolicitacoes(false) });
        };

        // O número do pedido é gravado logo após a aprovação: o aviso conjunto espera por ele.
        if (aguardandoPedido.has(c.id)) {
          if (c.status !== "pedidos_gerados") { clearTimeout(aguardandoPedido.get(c.id)); aguardandoPedido.delete(c.id); }
          else if (numero) pedidoGerado(numero);
        }
        if (prev === c.status || !recent(c.status_changed_at)) return;

        if (envolvido && p.eventType === "UPDATE") {
          if (c.status === "pedidos_gerados") {
            if (numero || c.kind === "contratos") pedidoGerado(numero);
            else aguardandoPedido.set(c.id, setTimeout(() => pedidoGerado(null), ESPERA_PEDIDO_MS));
            return;
          }
          const a = avisoMovimentacao(c.status, c.codigo_unico);
          if (a) avisar({ id: `status-${c.id}`, titulo: a.titulo, corpo: a.corpo, nativo: a.corpo, acao: "Ver solicitação", abrir: abrirSolicitacoes(false) });
          else avisar({ id: "toast-mudanca-status", titulo: TOAST_MUDANCA_STATUS, nativo: TOAST_MUDANCA_STATUS, acao: "Ver solicitação", abrir: abrirSolicitacoes(false) });
          return;
        }
        if (c.status === "aguardando_aprovacao") {
          const dept = c.data?.departamento ?? "";
          const inScope = isOwner || isAdmin || (isApprover && approverDepartments.includes(dept));
          if (inScope) avisar({ id: "toast-aprovacao-pendente", titulo: TOAST_APROVACAO_PENDENTE, nativo: TOAST_APROVACAO_PENDENTE, acao: "Ver aprovações", abrir: abrirSolicitacoes(true) });
        }
      })
      .subscribe();

    const onVisible = () => { if (!document.hidden) void refreshUnread(scope); };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      aguardandoPedido.forEach((t) => clearTimeout(t));
      supabase.removeChannel(ch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, fullName, buyerOnly, isApprover, isOwner, isAdmin, isBuyer, approverDepartments.join("|"), channelId]);
}

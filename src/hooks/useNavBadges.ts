import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { DATA_DE_CORTE_PRODUCAO_ISO } from "@/lib/cutoff";
import { getLastVisit, markVisit, type VisitKey } from "@/lib/last-visits";
import { DIRETORIA_EMAIL } from "@/lib/contratos";


export function useNavBadges() {
  const { user, isApprover, isBuyer, isOwner, isAdmin, isAuditor, isSolicitante, approverDepartments } = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [minhasCount, setMinhasCount] = useState(0);
  const [aprovacoesCount, setAprovacoesCount] = useState(0);
  const [adminCount, setAdminCount] = useState(0);
  const [historicoCount, setHistoricoCount] = useState(0);
  const [mensagensCount, setMensagensCount] = useState(0);

  const showMinhas = (isSolicitante || isApprover) && !isBuyer && !isAdmin && !isAuditor;
  const isDirector = user?.email?.toLowerCase() === DIRETORIA_EMAIL;
  const showAprovacoes = isApprover || isOwner || isAdmin || isAuditor || isDirector;
  const showAdmin = isAdmin; // apenas Proprietário/Admin veem cadastros pendentes
  const showHistorico = isBuyer || isAuditor; // Histórico completo (compradores/auditores)
  const approverScope = isApprover && !isOwner && !isAdmin && !isBuyer;


  useEffect(() => {
    let cancelled = false;
    const uid = user?.id;

    const sinceIso = (key: VisitKey) => {
      const lv = getLastVisit(uid, key);
      // Se nunca visitou, usa o corte de produção como piso — evita "999+" no primeiro acesso.
      return lv && lv > DATA_DE_CORTE_PRODUCAO_ISO ? lv : DATA_DE_CORTE_PRODUCAO_ISO;
    };

    // Mapa rota→chave. Quando o usuário está visualizando uma rota rastreada,
    // re-marcamos a visita a cada load() (incluindo disparos por realtime),
    // garantindo que o badge não persista após novas entradas enquanto a tela
    // está aberta.
    const routeKey = (): VisitKey | null => {
      if (pathname.startsWith("/minhas-solicitacoes")) return "minhas";
      if (pathname.startsWith("/historico")) return "historico";
      if (pathname.startsWith("/aprovacoes")) return "aprovacoes";
      if (pathname.startsWith("/admin")) return "admin";
      if (pathname.startsWith("/mensagens")) return "mensagens";
      return null;
    };

    const load = async () => {
      const currentKey = routeKey();
      if (currentKey && uid) markVisit(uid, currentKey);

      // Minhas Solicitações — novas desde a última visita
      if (showMinhas && user?.email) {
        if (currentKey === "minhas") {
          if (!cancelled) setMinhasCount(0);
        } else {
          const since = sinceIso("minhas");
          let q = supabase
            .from("kanban_cards")
            .select("id", { count: "exact", head: true })
            .gte("created_at", since);

          if (approverScope && approverDepartments.length > 0) {
            const deptList = approverDepartments.map((d) => `"${d.replace(/"/g, '\\"')}"`).join(",");
            q = q.or(`requester_email.ilike.${user.email},data->>departamento.in.(${deptList})`);
          } else {
            q = q.ilike("requester_email", user.email);
          }
          const { count } = await q;
          if (!cancelled) setMinhasCount(count ?? 0);
        }
      } else if (!cancelled) {
        setMinhasCount(0);
      }

      // Aprovações — novas entradas em "aguardando_aprovacao" desde a última visita
      if (showAprovacoes) {
        if (currentKey === "aprovacoes") {
          if (!cancelled) setAprovacoesCount(0);
        } else if (!isDirector && isApprover && !isOwner && approverDepartments.length === 0) {
          if (!cancelled) setAprovacoesCount(0);
        } else {
          const since = sinceIso("aprovacoes");
          let q = supabase
            .from("kanban_cards")
            .select("id", { count: "exact", head: true })
            .eq("status", "aguardando_aprovacao")
            .gte("status_changed_at", since);
          if (isDirector && !isOwner && !isAdmin && !isAuditor) {
            q = q.eq("kind", "contratos").eq("data->>aprovacao_diretoria", "true");
          } else if (isApprover && !isOwner && approverDepartments.length > 0) {
            const deptList = approverDepartments.map((d) => `"${d.replace(/"/g, '\\"')}"`).join(",");
            q = q.filter("data->>departamento", "in", `(${deptList})`);
          }
          const { count } = await q;
          if (!cancelled) setAprovacoesCount(count ?? 0);
        }
      } else if (!cancelled) {
        setAprovacoesCount(0);
      }

      // Admin — novos cadastros pendentes desde a última visita
      if (showAdmin) {
        if (currentKey === "admin") {
          if (!cancelled) setAdminCount(0);
        } else {
          const since = sinceIso("admin");
          const { count } = await supabase
            .from("buyer_applications")
            .select("id", { count: "exact", head: true })
            .eq("status", "pending")
            .gte("created_at", since);
          if (!cancelled) setAdminCount(count ?? 0);
        }
      } else if (!cancelled) {
        setAdminCount(0);
      }

      // Histórico (compradores/auditores) — novos cards desde a última visita
      if (showHistorico) {
        if (currentKey === "historico") {
          if (!cancelled) setHistoricoCount(0);
        } else {
          const since = sinceIso("historico");
          const { count } = await supabase
            .from("kanban_cards")
            .select("id", { count: "exact", head: true })
            .gte("created_at", since);
          if (!cancelled) setHistoricoCount(count ?? 0);
        }
      } else if (!cancelled) {
        setHistoricoCount(0);
      }
      // Mensagens — não lidas destinadas ao usuário (RLS já restringe o escopo)
      if (uid) {
        if (currentKey === "mensagens") {
          if (!cancelled) setMensagensCount(0);
        } else {
          const { count } = await supabase
            .from("card_messages")
            .select("id", { count: "exact", head: true })
            .is("read_at", null)
            .neq("sender_id", uid);
          if (!cancelled) setMensagensCount(count ?? 0);
        }
      } else if (!cancelled) {
        setMensagensCount(0);
      }
    };


    load();

    const ch = supabase
      .channel("nav-badges")
      .on("postgres_changes", { event: "*", schema: "public", table: "kanban_cards" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "buyer_applications" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "card_messages" }, () => load())
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(ch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, user?.email, isDirector, showMinhas, showAprovacoes, showAdmin, showHistorico, approverScope, isApprover, isOwner, approverDepartments.join("|"), pathname]);

  return { minhasCount, aprovacoesCount, adminCount, historicoCount, mensagensCount };
}

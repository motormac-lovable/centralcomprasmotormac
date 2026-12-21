import { createFileRoute } from "@tanstack/react-router";
import { RequestsHistoryView } from "@/components/RequestsHistoryView";

export const Route = createFileRoute("/historico")({
  head: () => ({
    meta: [
      { title: "Histórico de Solicitações — Motormac" },
      { name: "description", content: "Acompanhe suas solicitações emitidas e o status atual no Kanban." },
      { property: "og:title", content: "Histórico de Solicitações — Motormac" },
      { property: "og:description", content: "Consulte o histórico, os detalhes e as mensagens das solicitações Motormac." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HistoryPage,
});

// Todos os perfis veem a mesma tabela de Minhas Solicitações / Histórico.
// O que cada um enxerga e pode fazer continua decidido dentro de
// RequestsHistoryView (escopo por perfil) e pelas regras do banco.
function HistoryPage() {
  return <RequestsHistoryView history />;
}

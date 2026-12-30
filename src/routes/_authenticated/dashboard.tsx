import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useId, useMemo, useState } from "react";
import { ArrowRight, Trello, TrendingUp, AlertCircle, Filter, DollarSign, Clock, CheckCircle2, XCircle, Radio, Lightbulb, Timer, MessageSquare, Users } from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend, CartesianGrid,
  LineChart, Line, AreaChart, Area,
} from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { KIND_LABEL, STATUS_COLUMNS } from "@/lib/cards";
import { isCardSetorial } from "@/lib/sectoral";
import {
  DASHBOARD_DEFAULT_DATE_FROM, diaBrasilia, estatistica, formatarDuracao, intervalo, linhaDoTempo, marcos,
  noPeriodo, normalizarStatus, tempoPorEtapa, temposDeResposta,
  type ChatMessage, type Stat, type StatusEvent,
} from "@/lib/dashboard-metrics";
import type { Database } from "@/integrations/supabase/types";
import { DATA_DE_CORTE_PRODUCAO_ISO } from "@/lib/cutoff";

type Card = Database["public"]["Tables"]["kanban_cards"]["Row"];
type Kind = Database["public"]["Enums"]["card_kind"];

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { property: "og:title", content: "Dashboard Estratégico — Motormac" },
      { property: "og:description", content: "Indicadores estratégicos e operacionais das compras Motormac." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },

      { title: "Dashboard Estratégico — Motormac" },
      { name: "description", content: "Indicadores estratégicos e operacionais das compras Motormac." },
    ],
  }),
  component: DashboardPage,
});

const ALL = "__all__";

function parseValor(v: unknown): number {
  if (typeof v !== "string") return 0;
  // BR format "R$ 1.234,56" or "1234,56"
  const cleaned = v.replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function winnerValue(card: Card): number {
  const suppliers = (card.suppliers as unknown as Array<{ valor?: string; chosen?: boolean; escolhido?: boolean }>) ?? [];
  const winner = suppliers.find((s) => s.chosen || s.escolhido);
  if (winner) return parseValor(winner.valor);
  // fallback: mínimo entre cotações
  const vals = suppliers.map((s) => parseValor(s.valor)).filter((n) => n > 0);
  return vals.length ? Math.min(...vals) : 0;
}

function brl(n: number) {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
}

type Msg = ChatMessage;
const KINDS = ["compras", "contratos", "frete", "materiais"] as const;
const CORES = ["oklch(0.52 0.22 27)", "oklch(0.55 0.18 250)", "oklch(0.6 0.18 150)", "oklch(0.72 0.16 75)"];
const SEM_COMPRADOR = "Sem comprador";
const DIA = 86_400_000;
/** Agrupa o mesmo comprador mesmo com diferença de maiúsculas, acentos ou espaços (somente na leitura). */
const chaveComprador = (nome: string | null | undefined) =>
  (nome ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().toLowerCase() || SEM_COMPRADOR;

/** Lê todas as linhas em páginas, sem depender do limite por resposta. */
async function lerTudo<T>(pagina: (de: number, ate: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const out: T[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await pagina(de, de + 999);
    if (error) throw error;
    const linhas = (data ?? []) as T[];
    out.push(...linhas);
    if (linhas.length < 1000) break;
  }
  return out;
}

function DashboardPage() {
  const { isBuyer, isSectoralOnly } = useAuth();
  const canalId = useId();
  const [cards, setCards] = useState<Card[]>([]);
  const [events, setEvents] = useState<StatusEvent[]>([]);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [atualizadoEm, setAtualizadoEm] = useState<Date | null>(null);
  const [erro, setErro] = useState(false);
  const [fDe, setFDe] = useState(DASHBOARD_DEFAULT_DATE_FROM);
  const [fAte, setFAte] = useState("");
  const [fKind, setFKind] = useState<string>(ALL);
  const [fUnidade, setFUnidade] = useState<string>(ALL);
  const [fEmpresa, setFEmpresa] = useState<string>(ALL);
  const [fComprador, setFComprador] = useState<string>(ALL);
  const [fStatus, setFStatus] = useState<string>(ALL);
  const [fFluxo, setFFluxo] = useState<string>(ALL);
  const permitido = isBuyer && !isSectoralOnly;

  useEffect(() => {
    if (!permitido) return;
    let ativo = true;
    let seq = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const carregar = async () => {
      const minha = ++seq;
      try {
        // Para recuperar ou visualizar as solicitações DEMO anteriores aos testes reais, altere ou comente este filtro de data.
        const cs = await lerTudo<Card>((de, ate) => supabase.from("kanban_cards").select("*")
          .gte("created_at", DATA_DE_CORTE_PRODUCAO_ISO).order("created_at").order("id").range(de, ate));
        const ms = await lerTudo<Msg>((de, ate) => supabase.from("card_messages")
          .select("card_id, sender_id, sender_role, created_at")
          .gte("created_at", DATA_DE_CORTE_PRODUCAO_ISO).order("created_at").order("id").range(de, ate));
        // O registro automático de etapas é opcional: sem ele, os tempos vêm das observações.
        const evs = await lerTudo<StatusEvent>((de, ate) => supabase.from("card_status_events")
          .select("card_id, from_status, to_status, changed_at")
          .gte("changed_at", DATA_DE_CORTE_PRODUCAO_ISO).order("changed_at").order("id").range(de, ate)).catch(() => [] as StatusEvent[]);
        if (!ativo || minha !== seq) return;
        setCards(cs); setMessages(ms); setEvents(evs); setAtualizadoEm(new Date()); setErro(false);
      } catch {
        if (ativo && minha === seq) setErro(true);
      }
    };
    const agendar = () => { clearTimeout(timer); timer = setTimeout(carregar, 600); };
    void carregar();
    const channel = supabase
      .channel(`dashboard-${canalId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "kanban_cards" }, agendar)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "card_messages" }, agendar)
      .subscribe();
    return () => { ativo = false; clearTimeout(timer); void supabase.removeChannel(channel); };
  }, [permitido, canalId]);

  const unidades = useMemo(() => Array.from(new Set(cards.map((c) => c.unidade).filter(Boolean) as string[])).sort(), [cards]);
  const empresas = useMemo(() => Array.from(new Set(cards.map((c) => c.empresa).filter(Boolean) as string[])).sort(), [cards]);
  const nomeComprador = useMemo(() => {
    const nomes = new Map<string, string>();
    for (const c of cards) { const k = chaveComprador(c.buyer_name); if (!nomes.has(k)) nomes.set(k, c.buyer_name?.trim() || SEM_COMPRADOR); }
    return nomes;
  }, [cards]);
  const compradores = useMemo(
    () => Array.from(nomeComprador, ([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label, "pt-BR")),
    [nomeComprador],
  );

  const filtered = useMemo(
    () => cards.filter((c) =>
      noPeriodo(c.created_at, fDe, fAte) &&
      (fKind === ALL || c.kind === fKind) &&
      (fUnidade === ALL || c.unidade === fUnidade) &&
      (fEmpresa === ALL || c.empresa === fEmpresa) &&
      (fComprador === ALL || chaveComprador(c.buyer_name) === fComprador) &&
      (fStatus === ALL || normalizarStatus(c.status) === fStatus) &&
      (fFluxo === ALL || (fFluxo === "setorial") === isCardSetorial(c.data))),
    [cards, fDe, fAte, fKind, fUnidade, fEmpresa, fComprador, fStatus, fFluxo],
  );

  const m = useMemo(() => {
    const evPorCard = new Map<string, StatusEvent[]>();
    for (const e of events) { const l = evPorCard.get(e.card_id); if (l) l.push(e); else evPorCard.set(e.card_id, [e]); }
    const msgPorCard = new Map<string, Msg[]>();
    for (const x of messages) { const l = msgPorCard.get(x.card_id); if (l) l.push(x); else msgPorCard.set(x.card_id, [x]); }

    const etapa: Record<"solicitacoes_abertas" | "em_cotacao" | "aguardando_aprovacao", number[]> =
      { solicitacoes_abertas: [], em_cotacao: [], aguardando_aprovacao: [] };
    const aprovacaoGestor: number[] = [], ateDocs: number[] = [], ateRecebimento: number[] = [], ateProtocolo: number[] = [];
    const leadCompra: number[] = [], cicloCompleto: number[] = [];
    const respComprador: number[] = [], respSolicitante: number[] = [];
    const pedidoEm = new Map<string, number>();
    const push = (l: number[], v: number | null) => { if (v !== null) l.push(v); };

    for (const c of filtered) {
      const tl = linhaDoTempo(c, evPorCard.get(c.id));
      const t = tempoPorEtapa(tl);
      for (const k of ["solicitacoes_abertas", "em_cotacao", "aguardando_aprovacao"] as const) { const v = t[k]; if (v !== undefined) etapa[k].push(v); }
      const mc = marcos(c, tl);
      if (mc.pedido !== null) pedidoEm.set(c.id, mc.pedido);
      push(aprovacaoGestor, intervalo(mc.entradaAprovacao, mc.aprovado));
      push(leadCompra, intervalo(mc.criado, mc.pedido));
      push(ateDocs, intervalo(mc.pedido, mc.docs));
      push(ateRecebimento, intervalo(mc.docs, mc.recebido));
      push(ateProtocolo, intervalo(mc.pedido, mc.protocolo));
      push(cicloCompleto, intervalo(mc.criado, mc.recebido));
      const r = temposDeResposta(msgPorCard.get(c.id) ?? [], c.requester_id);
      respComprador.push(...r.compradorParaSolicitante);
      respSolicitante.push(...r.solicitanteParaComprador);
    }

    const fases = [
      { nome: "Solicitações abertas", ...estatistica(etapa.solicitacoes_abertas) },
      { nome: "Em cotação", ...estatistica(etapa.em_cotacao) },
      { nome: "Aguardando aprovação", ...estatistica(etapa.aguardando_aprovacao) },
      { nome: "Aprovação do gestor", ...estatistica(aprovacaoGestor) },
      { nome: "Pedido → documentos de faturamento", ...estatistica(ateDocs) },
      { nome: "Faturamento → recebimento", ...estatistica(ateRecebimento) },
      { nome: "Pedido → protocolo", ...estatistica(ateProtocolo) },
    ];
    return {
      fases, pedidoEm,
      leadCompra: estatistica(leadCompra), cicloCompleto: estatistica(cicloCompleto),
      respComprador: estatistica(respComprador), respSolicitante: estatistica(respSolicitante),
    };
  }, [filtered, events, messages]);

  if (!permitido) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-16 text-center">
        <AlertCircle className="h-10 w-10 mx-auto text-muted-foreground" />
        <h1 className="mt-4 text-2xl font-semibold">Acesso restrito a Compradores</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Seu cadastro ainda está pendente de aprovação. Quando aprovado, esta área será liberada.
        </p>
      </div>
    );
  }

  const st = (c: Card) => normalizarStatus(c.status);
  const concluidas = filtered.filter((c) => st(c) === "pedidos_gerados");
  const rejeitadas = filtered.filter((c) => st(c) === "cotacoes_rejeitadas").length;
  const open = filtered.length - concluidas.length - rejeitadas;

  const valorTotal = concluidas.reduce((s, c) => s + winnerValue(c), 0);
  const ticketMedio = concluidas.length ? valorTotal / concluidas.length : 0;
  const taxaConversao = filtered.length ? (concluidas.length / filtered.length) * 100 : 0;

  const statusCounts = STATUS_COLUMNS.map((s) => ({ name: s.label, count: filtered.filter((c) => st(c) === s.id).length, fill: s.tone }));
  const kindCounts = KINDS.map((k) => ({ name: KIND_LABEL[k], value: filtered.filter((c) => c.kind === k).length }));
  const valorPorTipo = KINDS.map((k) => ({
    name: KIND_LABEL[k],
    valor: concluidas.filter((c) => c.kind === k).reduce((s, c) => s + winnerValue(c), 0),
  }));

  const agrupar = (chave: (c: Card) => string) =>
    Object.entries(
      filtered.reduce<Record<string, { count: number; valor: number }>>((acc, c) => {
        const g = (acc[chave(c)] ??= { count: 0, valor: 0 });
        g.count += 1;
        g.valor += st(c) === "pedidos_gerados" ? winnerValue(c) : 0;
        return acc;
      }, {}),
    ).map(([name, v]) => ({ name, ...v }));
  const byUnidade = agrupar((c) => c.unidade || "Não informada").sort((a, b) => b.count - a.count);
  const byEmpresa = agrupar((c) => c.empresa || "Não informada").sort((a, b) => b.valor - a.valor);

  // Volume por comprador
  const porComprador = Object.entries(
    filtered.reduce<Record<string, { total: number; andamento: number; concluidas: number; rejeitadas: number; valor: number }>>((acc, c) => {
      const g = (acc[chaveComprador(c.buyer_name)] ??= { total: 0, andamento: 0, concluidas: 0, rejeitadas: 0, valor: 0 });
      g.total += 1;
      if (st(c) === "pedidos_gerados") { g.concluidas += 1; g.valor += winnerValue(c); }
      else if (st(c) === "cotacoes_rejeitadas") g.rejeitadas += 1;
      else g.andamento += 1;
      return acc;
    }, {}),
  ).map(([k, v]) => ({ name: nomeComprador.get(k) ?? k, ...v })).sort((a, b) => b.total - a.total);

  // Evolução no período: por dia; acima de 45 dias, por semana.
  const hoje = diaBrasilia(Date.now());
  const inicio = fDe || (filtered.length ? diaBrasilia(Math.min(...filtered.map((c) => new Date(c.created_at).getTime()))) : hoje);
  const fim = fAte || hoje;
  const t0 = Date.parse(`${inicio}T12:00:00Z`), t1 = Date.parse(`${fim}T12:00:00Z`);
  const nDias = Number.isFinite(t0) && Number.isFinite(t1) && t1 >= t0 ? Math.round((t1 - t0) / DIA) + 1 : 0;
  const passo = nDias > 45 ? 7 : 1;
  const serie: { label: string; abertas: number; concluidas: number; valor: number }[] = [];
  for (let i = 0; i < nDias; i += passo) {
    const [, mes, dia] = new Date(t0 + i * DIA).toISOString().slice(0, 10).split("-");
    serie.push({ label: `${dia}/${mes}`, abertas: 0, concluidas: 0, valor: 0 });
  }
  const balde = (iso: string) => serie[Math.floor(Math.round((Date.parse(`${iso}T12:00:00Z`) - t0) / DIA) / passo)];
  for (const c of filtered) {
    const b = balde(diaBrasilia(c.created_at));
    if (b) b.abertas += 1;
    const p = m.pedidoEm.get(c.id);
    const bp = p !== undefined ? balde(diaBrasilia(p)) : undefined;
    if (bp) { bp.concluidas += 1; bp.valor += winnerValue(c); }
  }

  // Top fornecedores
  const fornecedoresMap: Record<string, { count: number; valor: number }> = {};
  for (const c of concluidas) {
    const suppliers = (c.suppliers as unknown as Array<{ fornecedor?: string; valor?: string; chosen?: boolean; escolhido?: boolean }>) ?? [];
    const w = suppliers.find((s) => s.chosen || s.escolhido);
    if (w?.fornecedor) {
      const g = (fornecedoresMap[w.fornecedor] ??= { count: 0, valor: 0 });
      g.count += 1;
      g.valor += parseValor(w.valor);
    }
  }
  const topFornecedores = Object.entries(fornecedoresMap).map(([name, v]) => ({ name, ...v })).sort((a, b) => b.valor - a.valor).slice(0, 8);

  // Leituras automáticas (somente quando há dados suficientes)
  const fasesComDados = m.fases.filter((f) => f.media !== null);
  const fasesGrafico = fasesComDados.map((f) => ({ nome: f.nome, media: (f.media ?? 0) / 3_600_000, mediana: (f.mediana ?? 0) / 3_600_000 }));
  const gargalo = [...fasesComDados].sort((a, b) => (b.media ?? 0) - (a.media ?? 0))[0];
  const maiorCarteira = [...porComprador].filter((b) => b.andamento > 0).sort((a, b) => b.andamento - a.andamento)[0];
  const esperandoAprovacao = filtered.filter((c) => st(c) === "aguardando_aprovacao").length;
  const insights: string[] = [];
  if (gargalo) insights.push(`Maior tempo médio do processo: ${gargalo.nome} (${formatarDuracao(gargalo.media)} em ${gargalo.n} ${gargalo.n === 1 ? "registro" : "registros"}).`);
  if (maiorCarteira) insights.push(`Maior carteira em andamento: ${maiorCarteira.name}, com ${maiorCarteira.andamento} de ${open} ${open === 1 ? "solicitação aberta" : "solicitações abertas"}.`);
  if (esperandoAprovacao > 0) insights.push(`${esperandoAprovacao} ${esperandoAprovacao === 1 ? "solicitação aguarda" : "solicitações aguardam"} aprovação neste momento.`);
  if (m.respComprador.media !== null && m.respSolicitante.media !== null) {
    insights.push(m.respComprador.media <= m.respSolicitante.media
      ? "No chat, o comprador responde mais rápido do que o solicitante."
      : "No chat, o solicitante responde mais rápido do que o comprador.");
  }

  const filtrosAtivos = fDe !== DASHBOARD_DEFAULT_DATE_FROM || !!fAte || [fKind, fUnidade, fEmpresa, fComprador, fStatus, fFluxo].some((v) => v !== ALL);
  const limpar = () => {
    setFDe(DASHBOARD_DEFAULT_DATE_FROM); setFAte("");
    setFKind(ALL); setFUnidade(ALL); setFEmpresa(ALL); setFComprador(ALL); setFStatus(ALL); setFFluxo(ALL);
  };
  const horas = (v: unknown) => formatarDuracao(Number(v) * 3_600_000);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-accent text-accent-foreground px-3 py-1 text-xs font-medium mb-2">
            <TrendingUp className="h-3 w-3" /> Indicadores estratégicos
          </div>
          <h1 className="text-3xl font-semibold tracking-tight">Dashboard de Compras</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Combine filtros para analisar diferentes cenários de forma estratégica.
          </p>
          <p className="text-xs text-muted-foreground mt-1 inline-flex items-center gap-1.5" role="status">
            <Radio className="h-3 w-3" />
            {erro ? "Não foi possível atualizar os dados agora." : atualizadoEm
              ? `Atualização em tempo real · última leitura às ${atualizadoEm.toLocaleTimeString("pt-BR")}`
              : "Carregando indicadores…"}
          </p>
        </div>
        <Link
          to="/kanban"
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 transition"
        >
          <Trello className="h-4 w-4" />
          Ir para o Kanban
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Filtros */}
      <div className="rounded-2xl border bg-card p-4 shadow-sm">
        <div className="flex items-center gap-2 mb-3 text-sm font-semibold text-muted-foreground">
          <Filter className="h-4 w-4" /> Filtros estratégicos
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <FilterDate label="De (abertura)" value={fDe} onChange={setFDe} />
          <FilterDate label="Até (abertura)" value={fAte} onChange={setFAte} />
          <FilterSelect
            label="Comprador"
            value={fComprador}
            onChange={setFComprador}
            options={[{ value: ALL, label: "Todos os compradores" }, ...compradores]}
          />
          <FilterSelect
            label="Tipo de solicitação"
            value={fKind}
            onChange={setFKind}
            options={[{ value: ALL, label: "Todos os tipos" }, ...KINDS.map((k) => ({ value: k as string, label: KIND_LABEL[k as Kind] }))]}
          />
          <FilterSelect
            label="Etapa atual"
            value={fStatus}
            onChange={setFStatus}
            options={[{ value: ALL, label: "Todas as etapas" }, ...STATUS_COLUMNS.map((s) => ({ value: s.id as string, label: s.label }))]}
          />
          <FilterSelect
            label="Fluxo"
            value={fFluxo}
            onChange={setFFluxo}
            options={[{ value: ALL, label: "Oficial e setorial" }, { value: "oficial", label: "Compras oficial" }, { value: "setorial", label: "Compra setorial" }]}
          />
          <FilterSelect
            label="Unidade"
            value={fUnidade}
            onChange={setFUnidade}
            options={[{ value: ALL, label: "Todas as unidades" }, ...unidades.map((u) => ({ value: u, label: u }))]}
          />
          <FilterSelect
            label="Empresa"
            value={fEmpresa}
            onChange={setFEmpresa}
            options={[{ value: ALL, label: "Todas as empresas" }, ...empresas.map((e) => ({ value: e, label: e }))]}
          />
        </div>
        {filtrosAtivos && (
          <button onClick={limpar} className="mt-3 text-xs text-primary hover:underline">
            Limpar filtros
          </button>
        )}
      </div>

      {/* KPIs estratégicos */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard icon={<DollarSign className="h-4 w-4" />} label="Valor total comprado" value={brl(valorTotal)} accent="oklch(0.6 0.18 150)" />
        <KpiCard icon={<TrendingUp className="h-4 w-4" />} label="Ticket médio" value={brl(ticketMedio)} accent="oklch(0.55 0.18 250)" />
        <KpiCard icon={<Clock className="h-4 w-4" />} label="Lead time médio até o pedido" value={formatarDuracao(m.leadCompra.media)} accent="oklch(0.7 0.18 60)" />
        <KpiCard icon={<CheckCircle2 className="h-4 w-4" />} label="Taxa de conversão" value={`${taxaConversao.toFixed(1)}%`} accent="oklch(0.6 0.24 27)" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Solicitações abertas" value={open} accent="var(--primary)" />
        <MetricCard label="Pedidos gerados" value={concluidas.length} accent="oklch(0.6 0.18 150)" />
        <MetricCard label="Cotações rejeitadas" value={rejeitadas} accent="oklch(0.6 0.24 27)" />
        <MetricCard label="Total no período" value={filtered.length} accent="oklch(0.55 0.18 250)" />
      </div>

      {insights.length > 0 && (
        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
            <Lightbulb className="h-4 w-4" /> Leituras do período
          </h2>
          <ul className="grid gap-2 sm:grid-cols-2 text-sm">
            {insights.map((t) => <li key={t} className="rounded-lg bg-muted/50 px-3 py-2">{t}</li>)}
          </ul>
        </div>
      )}

      {/* Lead time */}
      <section className="space-y-4" aria-labelledby="lead-time">
        <div>
          <h2 id="lead-time" className="text-xl font-semibold tracking-tight flex items-center gap-2"><Timer className="h-5 w-5" /> Tempo de atendimento por fase</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Tempos em horas e dias corridos. Cada fase considera somente as solicitações que já saíram dela.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {m.fases.map((f) => <StatCard key={f.nome} label={f.nome} stat={f} unidade="solicitações" />)}
          <StatCard label="Abertura → recebimento (ciclo completo)" stat={m.cicloCompleto} unidade="solicitações" />
        </div>
        <ChartCard title="Onde o tempo é gasto — média e mediana por fase">
          {fasesGrafico.length === 0 ? <SemDados /> : (
            <ResponsiveContainer width="100%" height={Math.max(220, fasesGrafico.length * 52)}>
              <BarChart data={fasesGrafico} layout="vertical" margin={{ left: 20, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis type="number" tickFormatter={horas} />
                <YAxis type="category" dataKey="nome" width={230} tick={{ fontSize: 12 }} />
                <Tooltip formatter={horas} />
                <Legend />
                <Bar dataKey="media" name="Média" fill="oklch(0.55 0.18 250)" radius={[0, 6, 6, 0]} />
                <Bar dataKey="mediana" name="Mediana" fill="oklch(0.72 0.16 75)" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </section>

      {/* Chat */}
      <section className="space-y-4" aria-labelledby="chat">
        <div>
          <h2 id="chat" className="text-xl font-semibold tracking-tight flex items-center gap-2"><MessageSquare className="h-5 w-5" /> Tempo médio de resposta no chat</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Contado da primeira mensagem sem resposta até a resposta do outro lado, nas conversas a que você tem acesso.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <StatCard label="Comprador responde ao solicitante" stat={m.respComprador} unidade="respostas" />
          <StatCard label="Solicitante responde ao comprador" stat={m.respSolicitante} unidade="respostas" />
        </div>
      </section>

      {/* Compradores */}
      <section className="space-y-4" aria-labelledby="compradores">
        <h2 id="compradores" className="text-xl font-semibold tracking-tight flex items-center gap-2"><Users className="h-5 w-5" /> Volume por comprador</h2>
        <div className="grid gap-6 lg:grid-cols-2">
          <ChartCard title="Solicitações por comprador">
            {porComprador.length === 0 ? <SemDados /> : (
              <ResponsiveContainer width="100%" height={Math.max(240, porComprador.length * 40)}>
                <BarChart data={porComprador} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis type="number" allowDecimals={false} />
                  <YAxis type="category" dataKey="name" width={170} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="andamento" name="Em andamento" stackId="a" fill="oklch(0.55 0.18 250)" />
                  <Bar dataKey="concluidas" name="Pedidos gerados" stackId="a" fill="oklch(0.6 0.18 150)" />
                  <Bar dataKey="rejeitadas" name="Rejeitadas" stackId="a" fill="oklch(0.6 0.24 27)" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartCard>
          <ChartCard title="Resumo por comprador">
            {porComprador.length === 0 ? <SemDados /> : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs uppercase tracking-wider text-muted-foreground border-b">
                      <th className="py-2 pr-3 font-medium">Comprador</th>
                      <th className="py-2 px-2 font-medium text-right">Total</th>
                      <th className="py-2 px-2 font-medium text-right">Em andamento</th>
                      <th className="py-2 px-2 font-medium text-right">Pedidos</th>
                      <th className="py-2 px-2 font-medium text-right">Rejeitadas</th>
                      <th className="py-2 pl-2 font-medium text-right">Valor comprado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {porComprador.map((b) => (
                      <tr key={b.name} className="border-b last:border-0">
                        <td className="py-2 pr-3">{b.name}</td>
                        <td className="py-2 px-2 text-right tabular-nums font-semibold">{b.total}</td>
                        <td className="py-2 px-2 text-right tabular-nums">{b.andamento}</td>
                        <td className="py-2 px-2 text-right tabular-nums">{b.concluidas}</td>
                        <td className="py-2 px-2 text-right tabular-nums">{b.rejeitadas}</td>
                        <td className="py-2 pl-2 text-right tabular-nums">{brl(b.valor)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </ChartCard>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard title={`Evolução ${passo === 1 ? "diária" : "semanal"} — solicitações abertas e pedidos gerados`} className="lg:col-span-2">
          {serie.length === 0 ? <SemDados /> : (
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={serie}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Area type="monotone" dataKey="abertas" name="Solicitações abertas" stroke="oklch(0.55 0.18 250)" fill="oklch(0.55 0.18 250 / 0.25)" />
                <Area type="monotone" dataKey="concluidas" name="Pedidos gerados" stroke="oklch(0.6 0.18 150)" fill="oklch(0.6 0.18 150 / 0.25)" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title={`Valor comprado por ${passo === 1 ? "dia" : "semana"} (R$)`} className="lg:col-span-2">
          {serie.length === 0 ? <SemDados /> : (
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={serie}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tickFormatter={(v) => brl(Number(v))} width={90} />
                <Tooltip formatter={(v) => brl(Number(v))} />
                <Line type="monotone" dataKey="valor" name="Valor (R$)" stroke="oklch(0.6 0.18 150)" strokeWidth={3} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="Distribuição por etapa">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={statusCounts}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-12} textAnchor="end" height={60} />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" name="Solicitações" radius={[8, 8, 0, 0]}>
                {statusCounts.map((s, i) => <Cell key={i} fill={s.fill} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Volume por tipo de solicitação">
          {filtered.length === 0 ? <SemDados /> : (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={kindCounts} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={95} label>
                  {kindCounts.map((_, i) => <Cell key={i} fill={CORES[i] ?? "var(--primary)"} />)}
                </Pie>
                <Legend />
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="Valor comprado por tipo de solicitação (R$)">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={valorPorTipo}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis tickFormatter={(v) => brl(Number(v))} width={90} />
              <Tooltip formatter={(v) => brl(Number(v))} />
              <Bar dataKey="valor" name="Valor (R$)" radius={[8, 8, 0, 0]}>
                {valorPorTipo.map((_, i) => <Cell key={i} fill={CORES[i] ?? "var(--primary)"} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Solicitações por Unidade">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={byUnidade} layout="vertical" margin={{ left: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis type="number" allowDecimals={false} />
              <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="count" name="Solicitações" fill="var(--primary)" radius={[0, 8, 8, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Valor por Empresa (R$)">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={byEmpresa} layout="vertical" margin={{ left: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis type="number" tickFormatter={(v) => brl(Number(v))} />
              <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 12 }} />
              <Tooltip formatter={(v) => brl(Number(v))} />
              <Bar dataKey="valor" name="Valor (R$)" fill="oklch(0.6 0.18 150)" radius={[0, 8, 8, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Top Fornecedores por Valor" className="lg:col-span-2">
          {topFornecedores.length === 0 ? (
            <div className="flex items-center justify-center h-[300px] text-sm text-muted-foreground">
              <XCircle className="h-4 w-4 mr-2" /> Sem pedidos concluídos no recorte selecionado.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={topFornecedores} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis type="number" tickFormatter={(v) => brl(Number(v))} />
                <YAxis type="category" dataKey="name" width={180} tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v) => brl(Number(v))} />
                <Bar dataKey="valor" name="Valor (R$)" fill="oklch(0.55 0.18 250)" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>
    </div>
  );
}

function SemDados() {
  return <div className="flex items-center justify-center h-40 text-sm text-muted-foreground">Sem dados no período</div>;
}

function StatCard({ label, stat, unidade }: { label: string; stat: Stat; unidade: string }) {
  return (
    <div className="rounded-2xl border bg-card p-5 shadow-sm">
      <div className="text-xs text-muted-foreground uppercase tracking-wider">{label}</div>
      {stat.media === null ? (
        <div className="text-sm text-muted-foreground mt-3">Sem dados no período</div>
      ) : (
        <>
          <div className="text-2xl font-semibold mt-2">{formatarDuracao(stat.media)}</div>
          <div className="text-xs text-muted-foreground mt-1">
            Mediana {formatarDuracao(stat.mediana)} · {stat.n} {stat.n === 1 ? unidade.replace(/s$/, "").replace(/õe$/, "ão") : unidade}
          </div>
        </>
      )}
    </div>
  );
}

function FilterDate({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-muted-foreground mb-1">{label}</span>
      <input
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
      />
    </label>
  );
}

function FilterSelect({
  label, value, onChange, options,
}: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-muted-foreground mb-1">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </label>
  );
}

function KpiCard({ icon, label, value, accent }: { icon: React.ReactNode; label: string; value: string; accent: string }) {
  return (
    <div className="rounded-2xl border bg-card p-5 shadow-sm">
      <div className="flex items-center gap-2 text-xs text-muted-foreground uppercase tracking-wider">
        <span style={{ color: accent }}>{icon}</span> {label}
      </div>
      <div className="text-2xl font-semibold mt-2" style={{ color: accent }}>{value}</div>
    </div>
  );
}

function MetricCard({ label, value, accent }: { label: string; value: number; accent: string }) {
  return (
    <div className="rounded-2xl border bg-card p-5 shadow-sm">
      <div className="h-1 w-10 rounded-full mb-3" style={{ background: accent }} />
      <div className="text-xs text-muted-foreground uppercase tracking-wider">{label}</div>
      <div className="text-3xl font-semibold mt-1" style={{ color: accent }}>{value}</div>
    </div>
  );
}

function ChartCard({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border bg-card p-5 shadow-sm ${className}`}>
      <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">{title}</h3>
      {children}
    </div>
  );
}

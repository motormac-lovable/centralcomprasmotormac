import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Check, X, Search, ArrowRightLeft, Lightbulb } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { MATERIAIS_APOLLO } from "@/lib/apollo-data";
import { MATERIAL_BUYER, MATERIAL_BUYERS } from "@/lib/apollo-buyers";
import { classeMaterial } from "@/lib/apollo-classes";
import { loadMaterialBuyerOverrides } from "@/lib/material-buyers";
import { translateError } from "@/lib/error-messages";
import { sincronizarCompradorAbertas } from "@/lib/open-card-buyers";

type Suggestion = {
  id: string; codigos: string[]; to_buyer: string; motivo: string | null;
  suggested_by_name: string | null; status: string; created_at: string;
};

const LIMITE = 300;
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const INDEX = MATERIAIS_APOLLO.map((m) => {
  const { categoria, grupo } = classeMaterial(m.codigo);
  return { ...m, categoria, grupo, chave: norm(`${m.codigo} ${m.descricao} ${categoria} ${grupo} ${MATERIAL_BUYER[m.codigo] ?? ""}`) };
});

/** Materiais por comprador: busca instantânea, reclassificação (Admin/Proprietário) e sugestões (Comprador). */
export function MaterialBuyersPanel({ canManage }: { canManage: boolean }) {
  const { fullName, user } = useAuth();
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [sugs, setSugs] = useState<Suggestion[]>([]);
  const [q, setQ] = useState("");
  const busca = useDeferredValue(q);
  const [filtroBuyer, setFiltroBuyer] = useState("");
  const [filtroSit, setFiltroSit] = useState("");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [destino, setDestino] = useState("");
  const [motivo, setMotivo] = useState("");
  const [busy, setBusy] = useState(false);
  const [plataforma, setPlataforma] = useState<string[]>([]);
  useEffect(() => {
    supabase.rpc("list_platform_buyers").then(({ data }) =>
      setPlataforma((data ?? []).map((r) => r.full_name).filter(Boolean) as string[]));
  }, []);

  const reload = async () => {
    setOverrides(await loadMaterialBuyerOverrides().catch(() => ({})));
    const { data } = await supabase.from("material_buyer_suggestions").select("*")
      .eq("status", "pending").order("created_at", { ascending: false });
    setSugs((data ?? []) as Suggestion[]);
  };
  useEffect(() => { void reload(); }, []);

  const pendentes = useMemo(() => {
    const m = new Map<string, string>();
    for (const s of sugs) for (const c of s.codigos) m.set(c, s.to_buyer);
    return m;
  }, [sugs]);

  const compradoras = useMemo(() => {
    const m = new Map<string, string>();
    for (const n of [...MATERIAL_BUYERS, ...Object.values(overrides), ...plataforma]) {
      const t = n.trim(); const k = norm(t);
      if (t && !m.has(k)) m.set(k, t);
    }
    return Array.from(m.values()).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [overrides, plataforma]);
  const atual = (c: string) => overrides[c] ?? MATERIAL_BUYER[c] ?? "";

  const filtrados = useMemo(() => {
    const termos = norm(busca).split(/\s+/).filter(Boolean);
    return INDEX.filter((m) => {
      if (termos.length) {
        const linha = `${m.chave} ${norm(atual(m.codigo))} ${norm(pendentes.get(m.codigo) ?? "")} ${overrides[m.codigo] ? "reclassificado" : "padrao"}`;
        if (!termos.every((t) => linha.includes(t))) return false;
      }
      if (filtroBuyer && (filtroBuyer === "__sem" ? atual(m.codigo) !== "" : atual(m.codigo) !== filtroBuyer)) return false;
      if (filtroSit === "reclass" && !overrides[m.codigo]) return false;
      if (filtroSit === "pend" && !pendentes.has(m.codigo)) return false;
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busca, filtroBuyer, filtroSit, overrides, pendentes]);

  const toggle = (c: string) => setSel((p) => { const n = new Set(p); if (n.has(c)) n.delete(c); else n.add(c); return n; });
  const todosSel = filtrados.length > 0 && filtrados.every((m) => sel.has(m.codigo));
  const selTodos = () => setSel((p) => {
    const n = new Set(p);
    if (todosSel) filtrados.forEach((m) => n.delete(m.codigo)); else filtrados.forEach((m) => n.add(m.codigo));
    return n;
  });

  const aplicar = async (codigos: string[], buyer: string) => {
    for (let i = 0; i < codigos.length; i += 500) {
      const rows = codigos.slice(i, i + 500).map((codigo) => ({
        codigo, buyer_name: buyer, updated_by: user?.id ?? null, updated_by_name: fullName || user?.email || null,
        updated_at: new Date().toISOString(),
      }));
      const { error } = await supabase.from("material_buyer_overrides").upsert(rows);
      if (error) throw error;
    }
    // Cards em Solicitações Abertas com esses materiais passam ao novo comprador.
    const antes = (c: string) => overrides[c] ?? MATERIAL_BUYER[c] ?? null;
    const alvo = new Set(codigos);
    const n = await sincronizarCompradorAbertas(codigos, antes, (c) => (alvo.has(c) ? buyer : antes(c)));
    if (n > 0) toast.info(`${n} solicitação(ões) em Solicitações Abertas passaram para ${buyer}.`);
  };

  const executar = async () => {
    const codigos = Array.from(sel);
    if (!codigos.length || !destino) { toast.error("Selecione materiais e o comprador de destino"); return; }
    setBusy(true);
    try {
      if (canManage) {
        await aplicar(codigos, destino);
        toast.success(`${codigos.length} material(is) transferido(s) para ${destino}`);
      } else {
        const { error } = await supabase.from("material_buyer_suggestions").insert({
          codigos, to_buyer: destino, motivo: motivo.trim() || null,
          suggested_by: user?.id, suggested_by_name: fullName || user?.email || null,
        });
        if (error) throw error;
        toast.success("Sugestão enviada para aprovação do Administrador");
      }
      setSel(new Set()); setMotivo("");
      await reload();
    } catch (e) { toast.error(translateError(e)); } finally { setBusy(false); }
  };

  const decidir = async (s: Suggestion, aprovar: boolean) => {
    setBusy(true);
    try {
      if (aprovar) await aplicar(s.codigos, s.to_buyer);
      const { error } = await supabase.from("material_buyer_suggestions").update({
        status: aprovar ? "approved" : "rejected", decided_by: user?.id ?? null,
        decided_by_name: fullName || user?.email || null, decided_at: new Date().toISOString(),
      }).eq("id", s.id);
      if (error) throw error;
      toast.success(aprovar ? "Sugestão aprovada" : "Sugestão recusada");
      await reload();
    } catch (e) { toast.error(translateError(e)); } finally { setBusy(false); }
  };

  const desc = (c: string) => MATERIAIS_APOLLO.find((m) => m.codigo === c)?.descricao ?? "";

  return (
    <section className="mt-10 rounded-xl border bg-card p-5">
      <h2 className="text-lg font-semibold tracking-tight">Materiais por Comprador</h2>
      <p className="text-sm text-muted-foreground mt-1">
        {canManage
          ? "Busque materiais por qualquer palavra ou código, filtre por comprador e transfira individualmente ou em lote. As novas solicitações passam a usar o comprador definido aqui, e as que estão em Solicitações Abertas são atualizadas na hora."
          : "Consulte os materiais e sugira um novo comprador. A mudança só vale depois de aprovada pelo Administrador."}
      </p>

      {canManage && sugs.length > 0 && (
        <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3">
          <h3 className="text-sm font-semibold flex items-center gap-2"><Lightbulb className="h-4 w-4" /> Sugestões aguardando aprovação ({sugs.length})</h3>
          <ul className="mt-2 space-y-2">
            {sugs.map((s) => (
              <li key={s.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-md bg-white p-2 text-sm">
                <div className="min-w-0">
                  <div><b>{s.suggested_by_name ?? "Comprador"}</b> sugere passar {s.codigos.length} material(is) para <b>{s.to_buyer}</b></div>
                  <div className="text-xs text-muted-foreground truncate">
                    {s.codigos.slice(0, 5).map((c) => `${c} - ${desc(c)} (hoje: ${atual(c) || "sem comprador"})`).join(" · ")}
                    {s.codigos.length > 5 ? ` · +${s.codigos.length - 5}` : ""}
                  </div>
                  {s.motivo && <div className="text-xs italic">Motivo: {s.motivo}</div>}
                </div>
                <div className="flex shrink-0 gap-1">
                  <button disabled={busy} onClick={() => decidir(s, true)} className="inline-flex items-center gap-1 rounded-md bg-green-600 px-2 py-1 text-xs text-white"><Check className="h-3.5 w-3.5" /> Aprovar</button>
                  <button disabled={busy} onClick={() => decidir(s, false)} className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs"><X className="h-3.5 w-3.5" /> Recusar</button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_220px_200px]">
        <label className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por código, descrição, grupo, categoria ou comprador…"
            className="w-full rounded-md border bg-background py-2 pl-8 pr-3 text-sm" />
        </label>
        <select value={filtroBuyer} onChange={(e) => setFiltroBuyer(e.target.value)} className="rounded-md border bg-background px-2 py-2 text-sm">
          <option value="">Todos os compradores</option>
          {compradoras.map((b) => <option key={b} value={b}>{b}</option>)}
          <option value="__sem">Sem comprador</option>
        </select>
        <select value={filtroSit} onChange={(e) => setFiltroSit(e.target.value)} className="rounded-md border bg-background px-2 py-2 text-sm">
          <option value="">Todas as situações</option>
          <option value="reclass">Reclassificados</option>
          <option value="pend">Com sugestão pendente</option>
        </select>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-muted/50 p-2 text-sm">
        <span><b>{filtrados.length.toLocaleString("pt-BR")}</b> encontrados · <b>{sel.size.toLocaleString("pt-BR")}</b> selecionados</span>
        <button onClick={selTodos} className="rounded-md border bg-background px-2 py-1 text-xs">{todosSel ? "Desmarcar os filtrados" : "Selecionar todos os filtrados"}</button>
        {sel.size > 0 && <button onClick={() => setSel(new Set())} className="rounded-md border bg-background px-2 py-1 text-xs">Limpar seleção</button>}
        <span className="ml-auto flex flex-wrap items-center gap-2">
          <select value={destino} onChange={(e) => setDestino(e.target.value)} className="rounded-md border bg-background px-2 py-1 text-sm">
            <option value="">Comprador de destino…</option>
            {compradoras.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
          {!canManage && <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Motivo (opcional)" className="rounded-md border bg-background px-2 py-1 text-sm" />}
          <button disabled={busy || !sel.size || !destino} onClick={executar}
            className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground disabled:opacity-50">
            <ArrowRightLeft className="h-3.5 w-3.5" /> {canManage ? "Transferir selecionados" : "Sugerir novo comprador"}
          </button>
        </span>
      </div>

      <div className="mt-3 max-h-[520px] overflow-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-muted text-left text-xs">
            <tr>
              <th className="w-8 p-2"><input type="checkbox" checked={todosSel} onChange={selTodos} aria-label="Selecionar todos os filtrados" /></th>
              <th className="p-2">Código</th><th className="p-2">Descrição</th><th className="p-2">Comprador</th><th className="p-2">Situação</th>
            </tr>
          </thead>
          <tbody>
            {filtrados.slice(0, LIMITE).map((m) => {
              const pend = pendentes.get(m.codigo);
              return (
                <tr key={m.codigo} className="border-t hover:bg-muted/30">
                  <td className="p-2"><input type="checkbox" checked={sel.has(m.codigo)} onChange={() => toggle(m.codigo)} aria-label={`Selecionar ${m.codigo}`} /></td>
                  <td className="p-2 font-mono text-xs">{m.codigo}</td>
                  <td className="p-2">
                    <div>{m.descricao}</div>
                    {(m.grupo || m.categoria) && (
                      <div className="mt-0.5 flex flex-wrap gap-1 text-[11px] text-muted-foreground">
                        {m.grupo && <span className="rounded bg-muted px-1.5">Grupo: {m.grupo}</span>}
                        {m.categoria && <span className="rounded bg-muted px-1.5">Categoria: {m.categoria}</span>}
                      </div>
                    )}
                  </td>
                  <td className="p-2">
                    {canManage ? (
                      <select value={atual(m.codigo)} disabled={busy}
                        onChange={async (e) => { setBusy(true); try { await aplicar([m.codigo], e.target.value); toast.success(`Material ${m.codigo} agora é de ${e.target.value}`); await reload(); } catch (err) { toast.error(translateError(err)); } finally { setBusy(false); } }}
                        className="rounded border bg-background px-1 py-0.5 text-xs">
                        {!atual(m.codigo) && <option value="">Sem comprador</option>}
                        {compradoras.map((b) => <option key={b} value={b}>{b}</option>)}
                      </select>
                    ) : (atual(m.codigo) || "Sem comprador")}
                  </td>
                  <td className="p-2 text-xs">
                    {pend ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-800">Sugestão: {pend}</span>
                      : overrides[m.codigo] ? <span className="rounded-full bg-blue-100 px-2 py-0.5 text-blue-800">Reclassificado</span>
                      : <span className="text-muted-foreground">Padrão</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {filtrados.length > LIMITE && (
          <p className="p-2 text-center text-xs text-muted-foreground">
            Mostrando {LIMITE} de {filtrados.length.toLocaleString("pt-BR")}. Refine a busca para ver outros — "Selecionar todos os filtrados" inclui todos.
          </p>
        )}
      </div>
    </section>
  );
}

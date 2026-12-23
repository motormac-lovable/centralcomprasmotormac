import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { MATERIAIS_APOLLO } from "@/lib/apollo-data";
import { classeMaterial } from "@/lib/apollo-classes";
import { loadSectoralFlags } from "@/lib/sectoral";
import { translateError } from "@/lib/error-messages";
import { devolverSetoriaisAbertas } from "@/lib/open-card-buyers";
import { loadMaterialBuyerOverrides } from "@/lib/material-buyers";
import { getCompradoraByCodigo } from "@/lib/apollo-buyers";
import { Switch } from "@/components/ui/switch";

const LIMITE = 300;
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const INDEX = MATERIAIS_APOLLO.map((m) => {
  const { categoria, grupo } = classeMaterial(m.codigo);
  return { ...m, categoria, grupo, chave: norm(`${m.codigo} ${m.descricao} ${categoria} ${grupo}`) };
});

/** Autorizações de Compra Setorial: Admin/Proprietário liga ou desliga cada material. */
export function SectoralMaterialsPanel() {
  const { user, fullName } = useAuth();
  const [aut, setAut] = useState<Set<string>>(new Set());
  const [q, setQ] = useState("");
  const busca = useDeferredValue(q);
  const [sit, setSit] = useState("");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const reload = () => loadSectoralFlags().then(setAut).catch((e) => toast.error(translateError(String(e?.message ?? e))));
  useEffect(() => { void reload(); }, []);

  const filtrados = useMemo(() => {
    const termos = norm(busca).split(/\s+/).filter(Boolean);
    return INDEX.filter((m) => termos.every((t) => m.chave.includes(t))
      && (sit === "" || (sit === "on") === aut.has(m.codigo)));
  }, [busca, sit, aut]);

  const gravar = async (codigos: string[], autorizado: boolean) => {
    setBusy(true);
    try {
      const at = new Date().toISOString();
      for (let i = 0; i < codigos.length; i += 500) {
        const rows = codigos.slice(i, i + 500).map((codigo) => ({ codigo, autorizado, updated_by: user?.id ?? null, updated_by_name: fullName || null, updated_at: at }));
        const { error } = await (supabase as any).from("sectoral_material_flags").upsert(rows);
        if (error) throw error;
      }
      toast.success(`${codigos.length} material(is) ${autorizado ? "liberado(s)" : "bloqueado(s)"} para Compra Setorial.`);
      if (!autorizado) {
        // Abertas e Em Cotação com material bloqueado passam ao Compras oficial, sem mudar a etapa.
        await loadMaterialBuyerOverrides().catch(() => undefined);
        const n = await devolverSetoriaisAbertas(codigos, getCompradoraByCodigo);
        if (n > 0) toast.info(`${n} solicitação(ões) em Solicitações Abertas ou Em Cotação foram encaminhadas ao time de Compras.`);
      }
      setSel(new Set());
      await reload();
    } catch (e) {
      toast.error(translateError(e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e)));
    } finally { setBusy(false); }
  };

  const toggleSel = (c: string) => setSel((p) => { const n = new Set(p); if (n.has(c)) n.delete(c); else n.add(c); return n; });

  return (
    <section className="rounded-xl border bg-card p-5 space-y-4 mt-6">
      <div>
        <h2 className="text-lg font-semibold">Materiais — Autorizações de Compra Setorial</h2>
        <p className="text-sm text-muted-foreground">
          Materiais ligados podem ter a compra conduzida pelo próprio Comprador Setorial. Desligados seguem para o time de Compras, inclusive as solicitações em Solicitações Abertas ou Em Cotação. {aut.size} autorizados.
        </p>
      </div>
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="relative">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por código, descrição, grupo ou categoria…"
            className="w-full text-sm border rounded-md pl-9 pr-3 py-2 bg-background" />
        </div>
        <select value={sit} onChange={(e) => setSit(e.target.value)} className="text-sm border rounded-md px-2 py-2 bg-background">
          <option value="">Todas as situações</option>
          <option value="on">Autorizados</option>
          <option value="off">Não autorizados</option>
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted-foreground">Exibindo {Math.min(filtrados.length, LIMITE)} de {filtrados.length}</span>
        <button type="button" className="underline text-xs" onClick={() => setSel(new Set(filtrados.map((m) => m.codigo)))}>Selecionar todos os filtrados</button>
        {sel.size > 0 && <>
          <span className="font-medium">{sel.size} selecionado(s)</span>
          <button type="button" disabled={busy} onClick={() => gravar([...sel], true)} className="rounded-md bg-emerald-600 text-white px-3 py-1 text-xs disabled:opacity-50">Liberar selecionados</button>
          <button type="button" disabled={busy} onClick={() => gravar([...sel], false)} className="rounded-md bg-rose-600 text-white px-3 py-1 text-xs disabled:opacity-50">Bloquear selecionados</button>
          <button type="button" onClick={() => setSel(new Set())} className="underline text-xs">limpar seleção</button>
        </>}
      </div>
      <div className="max-h-[480px] overflow-auto border rounded-md">
        <table className="w-full text-sm">
          <thead className="bg-muted sticky top-0">
            <tr><th className="w-8 p-2" /><th className="text-left p-2">Código</th><th className="text-left p-2">Material</th><th className="text-left p-2">Grupo / Categoria</th><th className="p-2">Compra Setorial</th></tr>
          </thead>
          <tbody>
            {filtrados.slice(0, LIMITE).map((m) => (
              <tr key={m.codigo} className="border-t">
                <td className="p-2"><input type="checkbox" checked={sel.has(m.codigo)} onChange={() => toggleSel(m.codigo)} aria-label={`Selecionar ${m.codigo}`} /></td>
                <td className="p-2 font-mono">{m.codigo}</td>
                <td className="p-2">{m.descricao}</td>
                <td className="p-2 text-xs text-muted-foreground">{[m.grupo, m.categoria].filter(Boolean).join(" · ")}</td>
                <td className="p-2 text-center">
                  <Switch checked={aut.has(m.codigo)} disabled={busy} onCheckedChange={(v) => gravar([m.codigo], v)} aria-label={`Compra setorial ${m.codigo}`} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

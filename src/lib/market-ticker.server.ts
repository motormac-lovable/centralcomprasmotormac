import type { MarketTicker } from "./market-ticker";
import type { Quote } from "./market-ticker";
import { loadAgroNews } from "./agro-news.server";

const CACHE_TTL_MS = 18 * 60 * 1000;
const CACHE_KEY = "ticker_quotes_bcb_v3";

export async function fetchBCBQuote(code: number, label: string, symbol: string): Promise<Quote | null> {
  // Série 1 = USD/BRL, 21619 = EUR/BRL (SGS BCB — cotações diárias PTAX)
  const url = `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${code}/dados/ultimos/2?formato=json`;
  const resp = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!resp.ok) return null;
  const data = (await resp.json()) as Array<{ data: string; valor: string }>;
  if (data.length === 0) return null;
  const last = Number(data[data.length - 1]?.valor.replace(",", "."));
  const prev = data.length > 1 ? Number(data[0]?.valor.replace(",", ".")) : last;
  if (!Number.isFinite(last) || !Number.isFinite(prev)) return null;
  const change = prev > 0 ? ((last - prev) / prev) * 100 : 0;
  return {
    label,
    symbol,
    value: last,
    change_pct: change,
    updated_at: data[data.length - 1]?.data ?? "",
  };
}

async function fetchBrapiIbov(): Promise<Quote | null> {
  // Brapi — API pública e gratuita para B3
  try {
    const resp = await fetch("https://brapi.dev/api/quote/%5EBVSP", {
      signal: AbortSignal.timeout(8000),
    });
    if (!resp.ok) return null;
    const json = (await resp.json()) as { results?: Array<Record<string, unknown>> };
    const r = json.results?.[0];
    if (!r) return null;
    return {
      label: "IBOVESPA",
      symbol: "IBOV",
      value: Number(r.regularMarketPrice ?? 0),
      change_pct: Number(r.regularMarketChangePercent ?? 0),
      updated_at: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export async function loadMarketTicker(): Promise<MarketTicker> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: cached } = await supabaseAdmin.from("market_cache")
    .select("payload, fetched_at").eq("key", CACHE_KEY).maybeSingle();
  let ticker = cached?.payload as unknown as MarketTicker | undefined;
  const age = cached?.fetched_at ? Date.now() - new Date(cached.fetched_at).getTime() : Infinity;
  if (!ticker || age >= CACHE_TTL_MS) {
    const [usd, eur, ibov] = await Promise.allSettled([
      fetchBCBQuote(1, "Dólar Comercial", "USD/BRL"),
      fetchBCBQuote(21619, "Euro", "EUR/BRL"),
      fetchBrapiIbov(),
    ]);
    const quotes = {
      usd: usd.status === "fulfilled" ? usd.value : null,
      eur: eur.status === "fulfilled" ? eur.value : null,
      ibov: ibov.status === "fulfilled" ? ibov.value : null,
    };
    if (quotes.usd || quotes.eur || quotes.ibov) {
      ticker = { news: [], quotes, fetched_at: new Date().toISOString() };
      await supabaseAdmin.from("market_cache").upsert(
        { key: CACHE_KEY, payload: ticker, fetched_at: ticker.fetched_at },
        { onConflict: "key" },
      );
    }
  }
  // Notícias e carimbo usam o mesmo RSS da página, sem chamar outro RPC.
  const agro = await loadAgroNews();
  return {
    news: agro.items.map((item) => ({
      uuid: item.id, title: item.title, description: "", source: item.source,
      url: item.url, published_at: item.published_at, tag: item.topic,
    })),
    quotes: ticker?.quotes ?? { usd: null, eur: null, ibov: null },
    fetched_at: agro.items.length > 0 ? agro.fetched_at : ticker?.fetched_at ?? "",
  };
}

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ read: vi.fn(), upsert: vi.fn(), agro: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: () => ({
    select: () => ({ eq: () => ({ maybeSingle: mocks.read }) }),
    upsert: mocks.upsert,
  }) },
}));
vi.mock("./agro-news.server", () => ({ loadAgroNews: mocks.agro }));
import { fetchBCBQuote, loadMarketTicker } from "./market-ticker.server";

const news = {
  items: [{ id: "rss-1", title: "Notícia sobre crédito rural", topic: "Crédito Rural",
    source: "Jornal", url: "https://news.google.com/rss/articles/1", published_at: "2026-12-14T10:00:00Z" }],
  fetched_at: "2026-12-14T12:00:00Z",
};

beforeEach(() => {
  mocks.read.mockResolvedValue({ data: null });
  mocks.upsert.mockResolvedValue({ error: null });
  mocks.agro.mockResolvedValue(news);
});
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

describe("fontes gratuitas do ticker", () => {
  it("consulta taxas sem chave Marketaux e usa o mesmo RSS da página", async () => {
    const fetcher = vi.fn(async (url: string) => {
      expect(url).not.toContain("marketaux");
      if (url.includes("api.bcb.gov.br")) {
        return Response.json([{ data: "11/12/2026", valor: "5,00" }, { data: "14/12/2026", valor: "5,10" }]);
      }
      return new Response("", { status: 401 });
    });
    vi.stubGlobal("fetch", fetcher);
    const result = await loadMarketTicker();
    expect(result.news[0]?.uuid).toBe("rss-1");
    expect(result.fetched_at).toBe(news.fetched_at);
    expect(result.quotes.usd?.value).toBe(5.1);
    expect(result.quotes.usd?.change_pct).toBeCloseTo(2);
    expect(result.quotes.ibov).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(3);
  });
  it("indisponibilidade das taxas não impede as notícias RSS", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("indisponível")));
    const result = await loadMarketTicker();
    expect(result.news).toHaveLength(1);
    expect(result.quotes).toEqual({ usd: null, eur: null, ibov: null });
  });
  it("falha total não inventa data de atualização", async () => {
    mocks.agro.mockResolvedValue({ items: [], fetched_at: "" });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("indisponível")));
    expect((await loadMarketTicker()).fetched_at).toBe("");
  });
  it("dados inválidos do BCB não são apresentados como cotação", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json([{ data: "14/12/2026", valor: "inválido" }])));
    expect(await fetchBCBQuote(1, "Dólar", "USD/BRL")).toBeNull();
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ read: vi.fn(), upsert: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: () => ({
    select: () => ({ eq: () => ({ maybeSingle: mocks.read }) }), upsert: mocks.upsert,
  }) },
}));
import { loadAgroNews, parseItems } from "./agro-news.server";
const rss = `<rss><channel><item><title>Crédito rural &amp; economia brasileira</title>
<link>https://example.org/noticia</link><source>Jornal</source>
<pubDate>Mon, 14 Dec 2026 10:00:00 GMT</pubDate></item></channel></rss>`;
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });
describe("notícias RSS", () => {
  it("preserva fonte, data de publicação e acentos do RSS", () => {
    expect(parseItems(rss, "Crédito Rural", "nacional")[0]).toMatchObject({
      title: "Crédito rural & economia brasileira", source: "Jornal",
      published_at: "2026-12-14T10:00:00.000Z",
    });
  });
  it("recorre ao Bing quando Google falha, sem tradução paga", async () => {
    mocks.read.mockResolvedValue({ data: null });
    mocks.upsert.mockResolvedValue({ error: null });
    const fetcher = vi.fn(async (url: string) => {
      expect(url).toMatch(/^https:\/\/(news.google.com|www.bing.com)\//);
      return url.includes("news.google.com") ? new Response("", { status: 503 }) : new Response(rss);
    });
    vi.stubGlobal("fetch", fetcher);
    const result = await loadAgroNews();
    expect(result.items).toHaveLength(1);
    expect(fetcher.mock.calls.some(([url]) => url.includes("www.bing.com"))).toBe(true);
    expect(mocks.upsert).toHaveBeenCalledTimes(1);
  });
  it("mantém carimbo antigo no fallback, sem fingir atualização", async () => {
    const cached = { items: parseItems(rss, "Crédito Rural", "nacional"), fetched_at: "2020-01-01T00:00:00Z" };
    mocks.read.mockResolvedValue({ data: { payload: cached, fetched_at: cached.fetched_at } });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 503 })));
    expect((await loadAgroNews()).fetched_at).toBe(cached.fetched_at);
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
});

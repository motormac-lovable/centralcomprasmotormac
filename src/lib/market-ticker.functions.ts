import { createServerFn } from "@tanstack/react-start";
export type { NewsItem, Quote, MarketTicker } from "./market-ticker";

export const getMarketTicker = createServerFn({ method: "GET" }).handler(async () => {
  const { loadMarketTicker } = await import("./market-ticker.server");
  return loadMarketTicker();
});

import { createServerFn } from "@tanstack/react-start";
export type { AgroNewsItem, AgroNewsPayload } from "./agro-news";

export const getAgroNews = createServerFn({ method: "GET" }).handler(async () => {
  const { loadAgroNews } = await import("./agro-news.server");
  return loadAgroNews();
});

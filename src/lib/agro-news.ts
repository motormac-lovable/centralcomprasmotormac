export type AgroNewsItem = {
  id: string;
  topic: string;
  title: string;
  source: string;
  url: string;
  published_at: string;
  scope?: "nacional" | "internacional";
};

export type AgroNewsPayload = {
  items: AgroNewsItem[];
  fetched_at: string;
};


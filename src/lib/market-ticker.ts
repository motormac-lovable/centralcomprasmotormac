export type NewsItem = {
  uuid: string;
  title: string;
  description: string;
  source: string;
  url: string;
  image_url?: string | null;
  published_at: string;
  tag?: string;
};

export type Quote = {
  label: string;
  symbol: string;
  value: number;
  change_pct: number; // variação percentual do dia
  updated_at: string;
};

export type MarketTicker = {
  news: NewsItem[];
  quotes: {
    ibov: Quote | null;
    usd: Quote | null;
    eur: Quote | null;
  };
  fetched_at: string;
};


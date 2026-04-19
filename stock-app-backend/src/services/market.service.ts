import { finnhubRequest } from '../lib/finnhub';

export interface MarketOverview {
  marketPulse: string;
  hotSectors: string[];
  featuredStocks: { ticker: string; reason: string }[];
  indexMovements: {
    name: string;
    ticker: string;
    price: number;
    changePercent: number;
  }[];
  newsHeadlines: {
    headline: string;
    source: string;
  }[];
}

export async function getMarketOverview(): Promise<MarketOverview> {
  const spyQuote = await finnhubRequest('quote', { symbol: 'SPY' });
  const qqqQuote = await finnhubRequest('quote', { symbol: 'QQQ' });
  const diaQuote = await finnhubRequest('quote', { symbol: 'DIA' });

  const marketPulse = spyQuote.dp > 0 ? 'Risk-On' : 'Risk-Off';

  const hotSectors = ['AI', 'Semiconductors', 'Defense'];

  const featuredStocks = [
    { ticker: 'NVDA', reason: 'AI leader' },
    { ticker: 'LMT', reason: 'Defense spending' },
    { ticker: 'KO', reason: 'Stable dividend' },
  ];

  const indexMovements = [
    {
      name: 'S&P 500',
      ticker: 'SPY',
      price: spyQuote.c,
      changePercent: spyQuote.dp,
    },
    {
      name: 'NASDAQ',
      ticker: 'QQQ',
      price: qqqQuote.c,
      changePercent: qqqQuote.dp,
    },
    {
      name: 'Dow Jones',
      ticker: 'DIA',
      price: diaQuote.c,
      changePercent: diaQuote.dp,
    },
  ];

  const from = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000)
    .toISOString()
    .substring(0, 10);
  const to = new Date().toISOString().substring(0, 10);

  let newsHeadlines: { headline: string; source: string }[] = [];

  try {
    const news = await finnhubRequest('company-news', {
      symbol: 'SPY',
      from,
      to,
    });

    newsHeadlines = (news || []).slice(0, 5).map((item: any) => ({
      headline: item.headline,
      source: item.source,
    }));
  } catch (e) {
    newsHeadlines = [];
  }

  return {
    marketPulse,
    hotSectors,
    featuredStocks,
    indexMovements,
    newsHeadlines,
  };
}
import fetch from 'node-fetch';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
import { createClient } from '@supabase/supabase-js';

console.log('SUPABASE URL loaded:', process.env.NEXT_PUBLIC_SUPABASE_URL);
console.log(
  'SERVICE ROLE loaded:',
  process.env.SUPABASE_SERVICE_ROLE_KEY ? 'yes' : 'no'
);

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(SUPABASE_URL, SERVICE_KEY);

// Fetch S&P 500 list from Wikipedia
async function fetchSP500() {
  const res = await fetch(
    'https://en.wikipedia.org/wiki/List_of_S%26P_500_companies'
  );
  const html = await res.text();

  const regex = /<td>([A-Z\.]+)<\/td>\s*<td>(.*?)<\/td>/g;

  const stocks: { ticker: string; name: string }[] = [];

  let match;
  while ((match = regex.exec(html)) !== null) {
    stocks.push({
      ticker: match[1].replace('.', '-'),
      name: match[2],
    });
  }

  return stocks;
}

// Get existing tickers
async function getExistingTickers() {
  const { data } = await supabase
    .from('stocks_master')
    .select('ticker');

  return new Set(data?.map((d) => d.ticker));
}

async function run() {
  console.log('Fetching S&P 500...');
  const sp500 = await fetchSP500();

  console.log('Checking existing DB...');
  const existing = await getExistingTickers();

  const newStocks = sp500.filter(
    (s) => !existing.has(s.ticker)
  );

  console.log(`New stocks to insert: ${newStocks.length}`);

  const uniqueMap = new Map<string, {
    ticker: string;
    name: string;
    sector: null;
    industry: null;
    theme_tags: string[];
    industry_groups: string[];
    market_cap_bucket: string;
    risk_bucket: string;
    country: string;
    is_active: boolean;
  }>();
  
  for (const s of newStocks) {
    uniqueMap.set(s.ticker, {
      ticker: s.ticker,
      name: s.name,
      sector: null,
      industry: null,
      theme_tags: [],
      industry_groups: [],
      market_cap_bucket: 'large',
      risk_bucket: 'medium',
      country: 'US',
      is_active: true,
    });
  }
  
  const payload = Array.from(uniqueMap.values());
  
  console.log(`Unique rows to upsert: ${payload.length}`);
  
  const { error } = await supabase
    .from('stocks_master')
    .upsert(payload, { onConflict: 'ticker' });
  
  if (error) {
    throw error;
  } else {
    console.log('✅ Import completed');
  }
}

run();
/*
 * Finnhub helper to perform simple API requests.  The Finnhub API provides
 * real‑time stock quotes, company profiles, news, and fundamentals.  See
 * https://finnhub.io/docs/api for available endpoints.  This module
 * centralises the base URL and API key handling.
 */

const FINNHUB_API_KEY = process.env.FINNHUB_API_KEY;
const FINNHUB_BASE_URL = 'https://finnhub.io/api/v1';

if (!FINNHUB_API_KEY) {
  throw new Error('FINNHUB_API_KEY environment variable not set');
}

export async function finnhubRequest(
  endpoint: string,
  params: Record<string, string | number> = {}
): Promise<any> {
  const url = new URL(`${FINNHUB_BASE_URL}/${endpoint}`);
  // Append the API key and any additional query parameters
  url.searchParams.set('token', FINNHUB_API_KEY);
  Object.entries(params).forEach(([key, value]) => {
    url.searchParams.set(key, String(value));
  });

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`Finnhub request failed: ${res.status} ${res.statusText}`);
  }
  return res.json();
}
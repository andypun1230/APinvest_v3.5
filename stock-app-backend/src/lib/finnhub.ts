import { fetchWithRetry } from './api/fetchWithRetry';
import { externalApiClient, normalizeAxiosError } from './http/externalApiClient';

const FINNHUB_API_KEY = process.env.FINNHUB_API_KEY;
const FINNHUB_BASE_URL = 'https://finnhub.io/api/v1';

type FinnhubRequestOptions = {
  timeoutMs?: number;
  retries?: number;
};

if (!FINNHUB_API_KEY) {
  console.error('❌ FINNHUB_API_KEY is NOT set');
  throw new Error('FINNHUB_API_KEY environment variable not set');
} else {
  console.log('✅ FINNHUB_API_KEY loaded:', FINNHUB_API_KEY.slice(0, 6) + '****');
}

export async function finnhubRequest(
  endpoint: string,
  params: Record<string, string | number> = {},
  options: FinnhubRequestOptions = {}
): Promise<any> {
  const response = await finnhubRequestDetailed(endpoint, params, options);
  return response.data;
}

export async function finnhubRequestDetailed(
  endpoint: string,
  params: Record<string, string | number> = {},
  options: FinnhubRequestOptions = {}
): Promise<{
  data: any;
  status: number;
  statusText: string;
  headers: Record<string, string>;
}> {
  const { timeoutMs = 6500, retries = 1 } = options;
  const url = new URL(`${FINNHUB_BASE_URL}/${endpoint}`);

  url.searchParams.set('token', FINNHUB_API_KEY);
  Object.entries(params).forEach(([key, value]) => {
    url.searchParams.set(key, String(value));
  });

  console.log('[FINNHUB HELPER]', {
    endpoint,
    timeoutMs,
    retries,
    url: url.toString(),
  });

  try {
    return await fetchWithRetry(
      async () => {
        const response = await externalApiClient.get(url.toString(), {
          timeout: timeoutMs,
          responseType: 'json',
        });

        if (response.status < 200 || response.status >= 300) {
          throw new Error(`Finnhub request failed: ${response.status} ${response.statusText}`);
        }

        return {
          data: response.data,
          status: response.status,
          statusText: response.statusText,
          headers: Object.fromEntries(
            Object.entries(response.headers || {}).map(([key, value]) => [key, String(value)])
          ),
        };
      },
      {
        retries,
        retryDelayMs: 350,
      }
    );
  } catch (error) {
    throw normalizeAxiosError(error, timeoutMs);
  }
}
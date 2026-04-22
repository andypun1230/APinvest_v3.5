import { fetchWithRetry } from '../api/fetchWithRetry';
import { externalApiClient, normalizeAxiosError } from '../http/externalApiClient';

type YahooRequestOptions = {
  timeoutMs?: number;
  retries?: number;
  headers?: Record<string, string>;
};

export async function fetchYahooChart(
  url: string,
  options: YahooRequestOptions = {}
): Promise<{
  data: any;
  status: number;
  statusText: string;
  headers: Record<string, string>;
}> {
  const {
    timeoutMs = 6500,
    retries = 1,
    headers = {
      'User-Agent': 'Mozilla/5.0',
    },
  } = options;

  console.log('[YAHOO HELPER]', {
    timeoutMs,
    retries,
    url,
  });

  try {
    return await fetchWithRetry(
      async () => {
        const response = await externalApiClient.get(url, {
          timeout: timeoutMs,
          responseType: 'json',
          headers,
        });

        if (response.status < 200 || response.status >= 300) {
          throw new Error(`Yahoo request failed: ${response.status} ${response.statusText}`);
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
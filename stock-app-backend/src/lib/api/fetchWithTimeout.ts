import { externalApiClient, normalizeAxiosError } from '../http/externalApiClient';

type FetchWithTimeoutOptions = RequestInit & {
  timeoutMs?: number;
};

/*
 * Small fetch wrapper that aborts slow requests.
 * Keeping the timeout logic in one place makes the quote callers easier to read.
 */
export async function fetchWithTimeout(
  input: string | URL | globalThis.Request,
  options: FetchWithTimeoutOptions = {}
): Promise<Response> {
  const { timeoutMs = 6500, signal, headers, method, body } = options;
  const url = typeof input === 'string' || input instanceof URL ? input.toString() : input.url;

  try {
    const response = await externalApiClient.request({
      url,
      method: method || (body ? 'POST' : 'GET'),
      headers: headers as Record<string, string> | undefined,
      data: body,
      timeout: timeoutMs,
      signal,
      responseType: 'text',
    });

    const responseHeaders = new Headers();
    Object.entries(response.headers || {}).forEach(([key, value]) => {
      if (Array.isArray(value)) {
        responseHeaders.set(key, value.join(', '));
      } else if (typeof value === 'string') {
        responseHeaders.set(key, value);
      } else if (typeof value === 'number') {
        responseHeaders.set(key, String(value));
      }
    });

    const contentType = responseHeaders.get('content-type') || '';
    const responseBody = response.data ?? '';

    if (
      typeof responseBody === 'string' &&
      contentType.includes('application/json') &&
      !responseHeaders.get('content-type')
    ) {
      responseHeaders.set('content-type', 'application/json');
    }

    return new Response(responseBody, {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
    });
  } catch (error) {
    throw normalizeAxiosError(error, timeoutMs);
  }
}

export type RetryOptions = {
  retries?: number;
  retryDelayMs?: number;
  shouldRetry?: (error: unknown, attemptNumber: number) => boolean;
};

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableError(error: unknown) {
  const message = String((error as any)?.message || '').toLowerCase();
  const name = String((error as any)?.name || '').toLowerCase();

  return (
    name === 'aborterror' ||
    message.includes('timed out') ||
    message.includes('fetch failed') ||
    message.includes('socket') ||
    message.includes('econnreset') ||
    message.includes('und_err_socket') ||
    message.includes('429') ||
    message.includes('500') ||
    message.includes('502') ||
    message.includes('503') ||
    message.includes('504')
  );
}

/*
 * A light retry helper for flaky network calls.
 * We only retry the errors that are likely to succeed on the next attempt.
 */
export async function fetchWithRetry<T>(
  runner: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const {
    retries = 1,
    retryDelayMs = 350,
    shouldRetry = isRetryableError,
  } = options;

  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await runner();
    } catch (error) {
      lastError = error;

      if (attempt >= retries || !shouldRetry(error, attempt + 1)) {
        throw error;
      }

      await delay(retryDelayMs * (attempt + 1));
    }
  }

  throw lastError;
}

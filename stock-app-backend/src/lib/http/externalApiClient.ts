import axios, { AxiosError } from 'axios';
import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';

export const EXTERNAL_API_TRANSPORT = 'axios-keepalive-ipv4first';

let dnsConfigured = false;

function ensureServerDnsPreference() {
  if (dnsConfigured) {
    return;
  }

  try {
    // transport-layer fix: prefer IPv4 to avoid slow IPv6 resolution/routing
    dns.setDefaultResultOrder('ipv4first');
  } catch (error) {
    console.warn('[transport-layer fix] Unable to set ipv4first DNS preference:', error);
  }

  dnsConfigured = true;
}

ensureServerDnsPreference();

const httpAgent = new http.Agent({
  keepAlive: true,
});

const httpsAgent = new https.Agent({
  keepAlive: true,
});

// shared axios client
// preserve existing flow by centralizing keep-alive transport behavior here.
export const externalApiClient = axios.create({
  httpAgent,
  httpsAgent,
  timeout: 6500,
  maxRedirects: 5,
  validateStatus: () => true,
});

export function normalizeAxiosError(error: unknown, timeoutMs?: number) {
  const axiosError = error as AxiosError | undefined;
  const status = axiosError?.response?.status;

  if (axios.isAxiosError(error)) {
    if (axiosError.code === 'ECONNABORTED') {
      return new Error(`Request timed out after ${timeoutMs}ms`);
    }

    if (status) {
      return new Error(
        `Request failed: ${status} ${axiosError.response?.statusText || axiosError.message}`
      );
    }

    return new Error(axiosError.message || 'External request failed');
  }

  return error instanceof Error ? error : new Error(String(error || 'External request failed'));
}

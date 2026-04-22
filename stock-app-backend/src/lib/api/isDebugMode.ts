// DEBUG MODE ONLY
// These helpers keep the diagnostic mode isolated so the normal route flow
// stays unchanged unless the environment flag or query parameter enables it.

function parseDebugFlag(value: string | null) {
  if (!value) {
    return null;
  }

  const normalized = value.trim().toLowerCase();

  if (['1', 'true', 'yes', 'on'].includes(normalized)) {
    return true;
  }

  if (['0', 'false', 'no', 'off'].includes(normalized)) {
    return false;
  }

  return null;
}

function normalizeSymbol(value: string | null, fallback: string) {
  const rawValue = (value || fallback).trim().toUpperCase();
  const cleaned = rawValue.replace(/[^A-Z0-9.^-]/g, '');
  return cleaned || fallback;
}

export function isDebugModeEnabled(request?: Request) {
  const queryOverride = request
    ? parseDebugFlag(new URL(request.url).searchParams.get('debug'))
    : null;

  if (queryOverride !== null) {
    return queryOverride;
  }

  return String(process.env.STOCK_DEBUG_MODE || '').toLowerCase() === 'true';
}

export function getDebugSymbol(request?: Request, fallback = 'SPY') {
  if (!request) {
    return fallback;
  }

  const url = new URL(request.url);
  return normalizeSymbol(url.searchParams.get('symbol'), fallback);
}

export function getDebugRequestConfig(request?: Request, fallbackSymbol = 'SPY') {
  return {
    enabled: isDebugModeEnabled(request),
    symbol: getDebugSymbol(request, fallbackSymbol),
  };
}

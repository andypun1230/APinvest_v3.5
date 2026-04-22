export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
import { NextResponse } from 'next/server';
import {
  buildDebugRouteResponse,
  debugQuoteRequest,
  logDebugRouteSummary,
} from '../../../../lib/api/debugQuoteRequest';
import { getDebugRequestConfig } from '../../../../lib/api/isDebugMode';
import { getMarketOverview } from '../../../../services/market.service';

function getSymbolLabel(symbol: string) {
  const labels: Record<string, string> = {
    SPY: 'S&P 500',
    QQQ: 'Nasdaq 100',
    DIA: 'Dow Jones',
    '^VIX': 'VIX',
  };

  return labels[symbol] || symbol;
}

export async function GET(request: Request) {
  const debugConfig = getDebugRequestConfig(request, 'SPY');

  // DEBUG MODE ONLY
  if (debugConfig.enabled) {
    const startedMs = Date.now();
    const debugResult = await debugQuoteRequest({
      route: 'market-overview',
      symbol: debugConfig.symbol,
    });
    const data = {
      marketPulse: 'Cautious',
      hotSectors: [],
      featuredStocks: [],
      indexMovements: debugResult.quote
        ? [
            {
              name: getSymbolLabel(debugConfig.symbol),
              ticker: debugResult.quote.ticker,
              price: debugResult.quote.price,
              changePercent: debugResult.quote.changePercent,
            },
          ]
        : [],
      sectorRankings: [],
      topThemes: [],
      newsHeadlines: [],
      partial: debugResult.partial,
      updatedAt: new Date().toISOString(),
    };
    const timingMs = Date.now() - startedMs;

    logDebugRouteSummary({
      route: 'market-overview',
      symbol: debugConfig.symbol,
      source: debugResult.source,
      partial: debugResult.partial,
      timingMs,
      parallelMode: debugResult.parallelMode,
      winner: debugResult.winner,
      usedStaleCache: debugResult.usedStaleCache,
      bothProvidersFailed: debugResult.bothProvidersFailed,
    });

    return NextResponse.json(
      buildDebugRouteResponse({
        route: 'market-overview',
        symbol: debugConfig.symbol,
        source: debugResult.source,
        partial: debugResult.partial,
        timingMs,
        providerDiagnostics: debugResult.providerDiagnostics,
        rateLimitHeaders: debugResult.rateLimitHeaders,
        parallelMode: debugResult.parallelMode,
        winner: debugResult.winner,
        usedStaleCache: debugResult.usedStaleCache,
        bothProvidersFailed: debugResult.bothProvidersFailed,
        bothFailedErrors: debugResult.bothFailedErrors,
        data,
      })
    );
  }

  try {
    const overview = await getMarketOverview();
    return NextResponse.json(overview);
  } catch (error: any) {
    return NextResponse.json(
      {
        marketPulse: 'Cautious',
        hotSectors: [],
        featuredStocks: [],
        indexMovements: [],
        sectorRankings: [],
        topThemes: [],
        newsHeadlines: [],
        partial: true,
        updatedAt: new Date().toISOString(),
        error: error?.message || 'Market overview unavailable',
      },
      { status: 200 }
    );
  }
}

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
import { NextResponse } from 'next/server';
import {
  buildDebugRouteResponse,
  debugQuoteRequest,
  logDebugRouteSummary,
} from '../../../../lib/api/debugQuoteRequest';
import { getDebugRequestConfig } from '../../../../lib/api/isDebugMode';
import { getTopSectorRankings } from '../../../../services/market.service';

export async function GET(request: Request) {
  const debugConfig = getDebugRequestConfig(request, 'SPY');

  // DEBUG MODE ONLY
  if (debugConfig.enabled) {
    const startedMs = Date.now();
    const debugResult = await debugQuoteRequest({
      route: 'top-sectors',
      symbol: debugConfig.symbol,
    });
    const data = {
      items: debugResult.quote
        ? [
            {
              name: debugConfig.symbol,
              score: debugResult.quote.changePercent,
              changePercent: debugResult.quote.changePercent,
              breadthPercent: debugResult.quote.changePercent >= 0 ? 100 : 0,
              industryGroups: [],
              leaders: [debugConfig.symbol],
              stockCount: 1,
            },
          ]
        : [],
      failedSymbols: debugResult.quote ? [] : [debugConfig.symbol],
      partial: debugResult.partial,
      updatedAt: new Date().toISOString(),
    };
    const timingMs = Date.now() - startedMs;

    logDebugRouteSummary({
      route: 'top-sectors',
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
        route: 'top-sectors',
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
    const snapshot = await getTopSectorRankings();
    return NextResponse.json(snapshot);
  } catch (error: any) {
    return NextResponse.json(
      {
        items: [],
        failedSymbols: [],
        partial: true,
        updatedAt: new Date().toISOString(),
        error: error?.message || 'Top sectors unavailable',
      },
      { status: 200 }
    );
  }
}

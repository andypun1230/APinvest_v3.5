import { NextResponse } from 'next/server';
import { getStockSummary } from '../../../../services/stocks.service';
import { isTraditionalChinese, normalizeAppLanguage } from '../../../../lib/i18n/app-language';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ ticker: string }> }
) {
  const { ticker } = await params;
  const symbol = ticker.toUpperCase();
  const { searchParams } = new URL(request.url);
  const language = normalizeAppLanguage(searchParams.get('language'));

  try {
    const summary = await getStockSummary(ticker, language);
    return NextResponse.json(summary);
  } catch (e: any) {
    console.warn(`Stock detail route fell back to a partial response for ${symbol}:`, e);

    return NextResponse.json({
      ticker: symbol,
      name: symbol,
      price: 0,
      changePercent: 0,
      dailyChangePercent: 0,
      monthlyChangePercent: null,
      yearlyChangePercent: null,
      sector: isTraditionalChinese(language) ? '未知' : 'Unknown',
      industry: isTraditionalChinese(language) ? '未知' : 'Unknown',
      story: isTraditionalChinese(language)
        ? '暫時未能提供完整摘要，但股票頁面仍可正常載入。'
        : 'A full summary is unavailable right now, but the stock page can still load.',
      trend: 'mixed',
      strength: 1,
      risk: 2,
      momentum: 'mixed',
      whyMoved: isTraditionalChinese(language)
        ? '暫時未能提供近期股價變動詳情。'
        : 'Recent movement details are unavailable right now.',
      similarStocks: [],
      news: [],
      partial: true,
    });
  }
}

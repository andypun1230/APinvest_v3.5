import { NextResponse } from 'next/server';
import { getStockNews } from '../../../../../services/stocks.service';
import { normalizeAppLanguage } from '../../../../../lib/i18n/app-language';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ ticker: string }> }
) {
  try {
    const { ticker } = await params;
    const { searchParams } = new URL(request.url);
    const language = normalizeAppLanguage(searchParams.get('language'));
    const news = await getStockNews(ticker, language);
    return NextResponse.json(news);
  } catch (e: any) {
    console.warn('Stock news route fell back to an empty response:', e);
    return NextResponse.json([]);
  }
}

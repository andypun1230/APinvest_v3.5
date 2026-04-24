import { NextResponse } from 'next/server';
import { getStockWhyMoved } from '../../../../../services/stocks.service';
import { normalizeAppLanguage } from '../../../../../lib/i18n/app-language';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ ticker: string }> }
) {
  try {
    const { ticker } = await params;
    const { searchParams } = new URL(request.url);
    const language = normalizeAppLanguage(searchParams.get('language'));
    const text = await getStockWhyMoved(ticker, language);

    return NextResponse.json({ text });
  } catch (e: any) {
    console.warn('Stock why-moved route fell back to a partial response:', e);
    return NextResponse.json({
      text: 'No recent move summary yet.',
      partial: true,
    });
  }
}

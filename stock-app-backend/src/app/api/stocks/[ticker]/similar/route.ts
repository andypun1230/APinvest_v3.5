import { NextResponse } from 'next/server';
import { getSimilarStocksForSymbol } from '../../../../../services/stocks.service';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ ticker: string }> }
) {
  try {
    const { ticker } = await params;
    const { searchParams } = new URL(request.url);

    const excludeParam = searchParams.get('exclude') || '';
    const exclude = excludeParam
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);

    const similar = getSimilarStocksForSymbol(ticker)
      .filter((item) => !exclude.includes(item.ticker))
      .slice(0, 3);

    return NextResponse.json(similar);
  } catch (e: any) {
    return NextResponse.json([], { status: 200 });
  }
}

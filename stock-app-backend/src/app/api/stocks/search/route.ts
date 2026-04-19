import { NextResponse } from 'next/server';
import { searchStocks } from '../../../../services/stocks.service';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get('q') || '';
  const results = await searchStocks(q);
  return NextResponse.json(results);
}
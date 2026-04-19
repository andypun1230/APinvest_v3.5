import { NextResponse } from 'next/server';
import { finnhubRequest } from '../../../../../lib/finnhub';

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

    const peers = await finnhubRequest('stock/peers', { symbol: ticker.toUpperCase() });

    const uniquePeers = Array.from(
      new Set((peers || []).filter((peer: string) => peer && peer !== ticker.toUpperCase()))
    );

    const filtered = uniquePeers.filter((peer: string) => !exclude.includes(peer));

    const similar = filtered.slice(0, 3).map((peer: string) => ({
      ticker: peer,
      reason: 'Peer company',
    }));

    return NextResponse.json(similar);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
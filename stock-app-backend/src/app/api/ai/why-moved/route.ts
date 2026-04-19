import { NextResponse } from 'next/server';
import { explainWhyMoved } from '../../../../services/ai.service';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const symbol = body.symbol || '';
    const headlines: string[] = Array.isArray(body.headlines) ? body.headlines : [];
    const text = await explainWhyMoved(symbol, headlines);
    return NextResponse.json({ text });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
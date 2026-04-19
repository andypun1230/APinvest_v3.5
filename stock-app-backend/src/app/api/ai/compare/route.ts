import { NextResponse } from 'next/server';
import { compareStocks } from '../../../../services/ai.service';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { a, b, context } = body;
    const text = await compareStocks(a, b, context || '');
    return NextResponse.json({ text });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
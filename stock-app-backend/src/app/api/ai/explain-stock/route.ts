import { NextResponse } from 'next/server';
import {
  generateAiTakeaway,
  generateBeginnerView,
} from '../../../../services/ai.service';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, industry, mode } = body;

    let text = '';

    if (mode === 'beginner') {
      text = await generateBeginnerView(name, industry);
    } else {
      text = await generateAiTakeaway(name, industry);
    }

    return NextResponse.json({ text });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
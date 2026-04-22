import { NextResponse } from 'next/server';
import {
  generateAiTakeaway,
  generateBeginnerView,
} from '../../../../services/ai.service';
import { normalizeAppLanguage } from '../../../../lib/i18n/app-language';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, industry, mode } = body;
    const language = normalizeAppLanguage(body?.language);

    let text = '';

    if (mode === 'beginner') {
      text = await generateBeginnerView(name, industry, language);
    } else {
      text = await generateAiTakeaway(name, industry, language);
    }

    return NextResponse.json({ text });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

import { NextResponse } from 'next/server';
import { normalizeAppLanguage } from '../../../lib/i18n/app-language';
import { searchCatalog } from '../../../services/search.service';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get('q') || '';
    const language = normalizeAppLanguage(searchParams.get('language'));
    const results = await searchCatalog(q, language);
    return NextResponse.json(results);
  } catch (error: any) {
    console.warn('Search route fell back to empty grouped results:', error);
    return NextResponse.json({
      stocks: [],
      themes: [],
      sectors: [],
    });
  }
}

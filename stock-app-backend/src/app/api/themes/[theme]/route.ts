import { NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../../lib/supabase';

type StockRow = {
  ticker: string;
  name: string;
  industry_groups: string[] | null;
};

export async function GET(
  request: Request,
  { params }: { params: Promise<{ theme: string }> }
) {
  try {
    const { theme } = await params;
    const key = theme.toLowerCase();

    const { data, error } = await supabaseAdmin
      .from('stocks_master')
      .select('ticker, name, industry_groups')
      .contains('theme_tags', [key])
      .eq('is_active', true);

    if (error) {
      throw error;
    }

    const rows = (data || []) as StockRow[];

    const uniqueGroups = Array.from(
      new Set(
        rows.flatMap((row) => row.industry_groups || [])
      )
    ).sort();

    return NextResponse.json({
      theme: key,
      stocks: rows.map((row) => row.ticker),
      industryGroups: uniqueGroups,
    });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
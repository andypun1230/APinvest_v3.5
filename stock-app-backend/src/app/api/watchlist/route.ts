import { NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../lib/supabase';
import { getUserFromAuthHeader } from '../../../lib/auth';
import { searchStocks } from '../../../services/stocks.service';
import {
  buildCuratedStockCatalog,
  getCachedTickerNameMap,
} from '../../../lib/rankings/curatedStockCatalog';
import { sanitizeCompanyName } from '../../../lib/company-name';

type WatchlistRow = {
  id: string;
  user_id: string;
  ticker: string;
  bookmark_color: string | null;
  created_at: string;
  sort_order?: number | null;
  tags?: string[] | null;
  note?: string | null;
};

export async function GET(request: Request) {
  try {
    const user = await getUserFromAuthHeader(request);

    const { data, error } = await supabaseAdmin
      .from('watchlist_items')
      .select('*')
      .eq('user_id', user.id)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });

    if (error) {
      console.error('GET watchlist error:', error);
      throw error;
    }

    const rows = ((data || []) as WatchlistRow[]).map((row) => ({
      ...row,
      ticker: row.ticker.toUpperCase(),
      bookmark_color: row.bookmark_color || 'blue',
      tags: Array.isArray(row.tags) ? row.tags.filter(Boolean) : [],
      note: typeof row.note === 'string' && row.note.trim() ? row.note.trim() : null,
    }));

    const curatedCatalog = buildCuratedStockCatalog();
    const curatedByTicker = new Map(
      curatedCatalog.map((item) => [item.ticker.toUpperCase(), item])
    );
    const nameMap = await getCachedTickerNameMap();

    return NextResponse.json(
      rows.map((row) => {
        const metadata = curatedByTicker.get(row.ticker);

        return {
          ...row,
          company_name: sanitizeCompanyName(nameMap.get(row.ticker), row.ticker) || row.ticker,
          tag: metadata?.themeNames?.[0] || metadata?.industryGroups?.[0] || null,
          sector_name: metadata?.sectorNames?.[0] || null,
          tags: row.tags,
        };
      })
    );
  } catch (e: any) {
    console.error('GET /api/watchlist failed:', e);
    return NextResponse.json({ error: e.message }, { status: 401 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getUserFromAuthHeader(request);
    const body = await request.json();
    const { ticker, bookmarkColor = 'blue', tags = [], note } = body;

    if (!ticker) {
      return NextResponse.json({ error: 'Missing ticker' }, { status: 400 });
    }

    const normalizedTicker = String(ticker).toUpperCase().trim();
    const normalizedNote =
      typeof note === 'string' && note.trim() ? note.trim().slice(0, 220) : null;

    const searchResults = await searchStocks(normalizedTicker);
    const exactMatch = (searchResults || []).find(
      (item: any) => item?.ticker?.toUpperCase() === normalizedTicker
    );

    if (!exactMatch) {
      return NextResponse.json({ error: 'Invalid ticker' }, { status: 400 });
    }

    const { data: existing, error: existingError } = await supabaseAdmin
      .from('watchlist_items')
      .select('*')
      .eq('user_id', user.id)
      .eq('ticker', normalizedTicker)
      .maybeSingle();

    if (existingError) {
      console.error('Check existing watchlist item failed:', existingError);
      throw existingError;
    }

    if (existing) {
      const { data: updated, error: updateError } = await supabaseAdmin
        .from('watchlist_items')
        .update({
          bookmark_color: bookmarkColor,
          tags: Array.isArray(tags) ? tags.filter(Boolean) : [],
          note: normalizedNote,
        })
        .eq('user_id', user.id)
        .eq('ticker', normalizedTicker)
        .select()
        .single();

      if (updateError) {
        console.error('Update watchlist item failed:', updateError);
        throw updateError;
      }

      return NextResponse.json(updated);
    }

    const { data: maxOrderRow } = await supabaseAdmin
      .from('watchlist_items')
      .select('sort_order')
      .eq('user_id', user.id)
      .order('sort_order', { ascending: false })
      .limit(1)
      .maybeSingle();

    const nextSortOrder =
      typeof maxOrderRow?.sort_order === 'number' ? maxOrderRow.sort_order + 1 : 0;

    const { data: inserted, error: insertError } = await supabaseAdmin
      .from('watchlist_items')
      .insert({
        user_id: user.id,
        ticker: normalizedTicker,
        bookmark_color: bookmarkColor,
        sort_order: nextSortOrder,
        tags: Array.isArray(tags) ? tags.filter(Boolean) : [],
        note: normalizedNote,
      })
      .select()
      .single();

    if (insertError) {
      console.error('Insert watchlist item failed:', insertError);
      throw insertError;
    }

    return NextResponse.json(inserted);
  } catch (e: any) {
    console.error('POST /api/watchlist failed:', e);
    return NextResponse.json({ error: e.message }, { status: 401 });
  }
}

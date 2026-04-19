import { NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../../lib/supabase';
import { getUserFromAuthHeader } from '../../../../lib/auth';

export async function POST(request: Request) {
  try {
    const user = await getUserFromAuthHeader(request);
    const body = await request.json();
    const { items } = body;

    if (!Array.isArray(items)) {
      return NextResponse.json({ error: 'Invalid items payload' }, { status: 400 });
    }

    for (const item of items) {
      if (!item?.ticker || typeof item?.sortOrder !== 'number') continue;

      const { error } = await supabaseAdmin
        .from('watchlist_items')
        .update({ sort_order: item.sortOrder })
        .eq('user_id', user.id)
        .eq('ticker', String(item.ticker).toUpperCase());

      if (error) {
        console.error('Reorder update failed:', error);
        throw error;
      }
    }

    return NextResponse.json({ success: true });
  } catch (e: any) {
    console.error('POST /api/watchlist/reorder failed:', e);
    return NextResponse.json({ error: e.message }, { status: 401 });
  }
}
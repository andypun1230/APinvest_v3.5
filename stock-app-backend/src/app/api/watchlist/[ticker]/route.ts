import { NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../../lib/supabase';
import { getUserFromAuthHeader } from '../../../../lib/auth';

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ ticker: string }> }
) {
  try {
    const user = await getUserFromAuthHeader(request);
    const { ticker } = await params;

    const { error } = await supabaseAdmin
      .from('watchlist_items')
      .delete()
      .eq('user_id', user.id)
      .eq('ticker', ticker.toUpperCase());

    if (error) {
      console.error('DELETE watchlist item failed:', error);
      throw error;
    }

    return NextResponse.json({ success: true });
  } catch (e: any) {
    console.error('DELETE /api/watchlist/[ticker] failed:', e);
    return NextResponse.json({ error: e.message }, { status: 401 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ ticker: string }> }
) {
  try {
    const user = await getUserFromAuthHeader(request);
    const { ticker } = await params;
    const body = await request.json();
    const { bookmarkColor } = body;

    if (!bookmarkColor) {
      return NextResponse.json(
        { error: 'Missing bookmarkColor' },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from('watchlist_items')
      .update({ bookmark_color: bookmarkColor })
      .eq('user_id', user.id)
      .eq('ticker', ticker.toUpperCase())
      .select()
      .single();

    if (error) {
      console.error('PATCH watchlist item failed:', error);
      throw error;
    }

    return NextResponse.json(data);
  } catch (e: any) {
    console.error('PATCH /api/watchlist/[ticker] failed:', e);
    return NextResponse.json({ error: e.message }, { status: 401 });
  }
}
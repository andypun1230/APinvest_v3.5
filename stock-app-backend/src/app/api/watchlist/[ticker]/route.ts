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
    const { bookmarkColor, tags } = body;
    const hasNote = Object.prototype.hasOwnProperty.call(body, 'note');
    const note =
      typeof body.note === 'string' && body.note.trim() ? body.note.trim().slice(0, 220) : null;

    if (!bookmarkColor && !Array.isArray(tags) && !hasNote) {
      return NextResponse.json(
        { error: 'Missing bookmarkColor, tags, or note' },
        { status: 400 }
      );
    }

    const updates: Record<string, any> = {};
    if (bookmarkColor) {
      updates.bookmark_color = bookmarkColor;
    }
    if (Array.isArray(tags)) {
      updates.tags = tags.filter(Boolean);
    }
    if (hasNote) {
      updates.note = note;
    }

    const { data, error } = await supabaseAdmin
      .from('watchlist_items')
      .update(updates)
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

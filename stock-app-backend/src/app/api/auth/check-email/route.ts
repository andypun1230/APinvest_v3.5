import { NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../../lib/supabase';

function normalizeEmail(value: string | null) {
  return (value || '').trim().toLowerCase();
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const email = normalizeEmail(searchParams.get('email'));

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ exists: false });
  }

  try {
    const perPage = 1000;
    let page = 1;

    while (page <= 20) {
      const { data, error } = await supabaseAdmin.auth.admin.listUsers({
        page,
        perPage,
      });

      if (error) {
        console.warn('[AUTH CHECK EMAIL] Unable to check email availability.');
        return NextResponse.json({ exists: false, partial: true });
      }

      const users = data?.users || [];
      const exists = users.some((user) => normalizeEmail(user.email || null) === email);

      if (exists) {
        return NextResponse.json({ exists: true });
      }

      if (users.length < perPage) {
        break;
      }

      page += 1;
    }

    return NextResponse.json({ exists: false });
  } catch (_error) {
    console.warn('[AUTH CHECK EMAIL] Email availability check failed.');
    return NextResponse.json({ exists: false, partial: true });
  }
}

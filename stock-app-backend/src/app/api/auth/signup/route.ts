import { NextResponse } from 'next/server';
import { signUp } from '../../../../services/auth.service';

// POST /api/auth/signup { email, password }
export async function POST(request: Request) {
  try {
    const { email, password } = await request.json();
    if (!email || !password) {
      return NextResponse.json({ error: 'Missing email or password' }, { status: 400 });
    }
    const data = await signUp(email, password);
    return NextResponse.json(data);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
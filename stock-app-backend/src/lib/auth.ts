import { supabaseAdmin } from './supabase';

export async function getUserFromAuthHeader(request: Request) {
  const authHeader = request.headers.get('authorization');

  if (!authHeader) {
    throw new Error('Missing Authorization header');
  }

  const [scheme, token] = authHeader.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw new Error('Invalid Authorization header');
  }

  const { data, error } = await supabaseAdmin.auth.getUser(token);

  if (error || !data.user) {
    throw new Error('Invalid or expired token');
  }

  return data.user;
}
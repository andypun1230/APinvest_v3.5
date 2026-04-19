import { supabase } from '../lib/supabase';

/*
 * Watchlist CRUD operations.  A simple design is used here: each user has
 * a single default watchlist, and tickers are stored in the
 * watchlist_items table.  Supabase Row Level Security should enforce
 * ownership.
 */

export async function getWatchlist(userId: string) {
  const { data, error } = await supabase
    .from('watchlist_items')
    .select('ticker')
    .eq('user_id', userId);
  if (error) throw error;
  return data.map((d: any) => d.ticker);
}

export async function addToWatchlist(userId: string, ticker: string) {
  const { error } = await supabase
    .from('watchlist_items')
    .insert({ user_id: userId, ticker: ticker.toUpperCase() });
  if (error) throw error;
  return { success: true };
}

export async function removeFromWatchlist(userId: string, ticker: string) {
  const { error } = await supabase
    .from('watchlist_items')
    .delete()
    .eq('user_id', userId)
    .eq('ticker', ticker.toUpperCase());
  if (error) throw error;
  return { success: true };
}
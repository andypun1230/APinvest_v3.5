-- Create watchlist_items table
create table if not exists watchlist_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  ticker text not null,
  created_at timestamptz default now(),
  constraint unique_user_ticker unique (user_id, ticker)
);
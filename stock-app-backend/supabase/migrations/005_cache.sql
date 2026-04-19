-- Create cached_stock_snapshots table
create table if not exists cached_stock_snapshots (
  ticker text primary key,
  quote_json jsonb,
  profile_json jsonb,
  news_json jsonb,
  updated_at timestamptz default now()
);
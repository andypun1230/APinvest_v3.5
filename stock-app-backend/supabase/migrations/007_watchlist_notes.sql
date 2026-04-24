alter table if exists watchlist_items
  add column if not exists note text;

alter table if exists watchlist_items
  add column if not exists bookmark_color text default 'blue';

alter table if exists watchlist_items
  add column if not exists sort_order integer;

alter table if exists watchlist_items
  add column if not exists tags text[] default '{}'::text[];

update watchlist_items
set
  bookmark_color = coalesce(bookmark_color, 'blue'),
  tags = coalesce(tags, '{}'::text[])
where bookmark_color is null or tags is null;

-- Create ai_conversations table
create table if not exists ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null,
  input_json jsonb not null,
  output_text text not null,
  created_at timestamptz default now()
);
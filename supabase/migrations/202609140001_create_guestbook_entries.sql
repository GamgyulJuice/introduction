-- Run manually in Supabase Dashboard > SQL Editor.
-- Before using the site, enable Authentication > Providers > Anonymous Sign-Ins.

create table if not exists public.guestbook_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name varchar(20) not null check (char_length(trim(name)) between 1 and 20),
  message varchar(120) not null check (char_length(trim(message)) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists guestbook_entries_created_at_idx on public.guestbook_entries (created_at desc);
create index if not exists guestbook_entries_user_id_idx on public.guestbook_entries (user_id);

create or replace function public.set_updated_at()
returns trigger language plpgsql security invoker set search_path = public
as $$ begin new.updated_at = now(); return new; end; $$;

drop trigger if exists guestbook_entries_set_updated_at on public.guestbook_entries;
create trigger guestbook_entries_set_updated_at before update on public.guestbook_entries
for each row execute procedure public.set_updated_at();

alter table public.guestbook_entries enable row level security;

-- Everyone may read the guestbook; only the anonymous user who created a row may change it.
create policy "Anyone can read guestbook entries" on public.guestbook_entries for select using (true);
create policy "Authenticated visitors can add their own entries" on public.guestbook_entries for insert to authenticated with check (auth.uid() = user_id);
create policy "Visitors can update only their entries" on public.guestbook_entries for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Visitors can delete only their entries" on public.guestbook_entries for delete to authenticated using (auth.uid() = user_id);

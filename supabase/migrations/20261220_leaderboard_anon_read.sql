-- Allow anonymous (guest) and authenticated users to read public leaderboard data.
-- Preserves existing write policies (e.g. scores_insert_own, scores_delete_own).

grant usage on schema public to anon, authenticated;
grant select on table public.scores to anon, authenticated;
grant select on table public.profiles to anon, authenticated;

alter table public.scores enable row level security;
alter table public.profiles enable row level security;

drop policy if exists scores_public_read on public.scores;
create policy scores_public_read
  on public.scores
  for select
  to anon, authenticated
  using (true);

drop policy if exists profiles_public_read on public.profiles;
create policy profiles_public_read
  on public.profiles
  for select
  to anon, authenticated
  using (true);

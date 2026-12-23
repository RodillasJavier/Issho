-- user_anime_entries' UPDATE policy had `using (auth.uid() is not null)`:
-- any signed-in user, not the row's owner. WITH CHECK only validates the NEW
-- row (`auth.uid() = user_id`), so it did not stop someone targeting another
-- user's row and rewriting `user_id` to their own. Since SELECT is
-- friend-gated, "someone" means any accepted friend: one request moved a
-- friend's list row — status, rating and private notes — into the caller's
-- list and out of its owner's.
--
-- Strangers were only protected by accident. PostgREST always filters on a
-- column, which makes Postgres apply the SELECT policy too; in plain SQL an
-- UPDATE with no WHERE clause took every row in the table.
--
-- This is the shape 20260808074426 fixed on `votes`, which this table was
-- overlooked for. Also narrowed from `to public` to `to authenticated`, as
-- that migration did: anon has no uid to match and no business here.
alter policy "Enable update for users based on user_id"
  on public.user_anime_entries
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

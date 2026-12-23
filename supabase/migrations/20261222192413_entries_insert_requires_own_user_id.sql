-- entries' INSERT policy had no ownership check at all (`with check (true)`).
-- `user_id` only DEFAULTS to auth.uid(), and the table grants INSERT on every
-- column, so any signed-in user could post an entry under any other user's id.
-- The forged post then shows up in that user's friends' feeds, on their
-- profile and on /entry/:id as theirs; the forger cannot even see it
-- afterwards, which makes it a blind write but not a harmless one.
--
-- This is the same hole 20260808171640 closed on `comments`. Unlike comments
-- there is no visibility predicate to add: an entry is about an anime, which
-- is public, not about something another user owns.
--
-- Both client call sites (publishEntry in CreateEntry.tsx and
-- createStatusUpdateEntry in userAnimeList.ts) already send the signed-in
-- user's own id, so nothing in the app changes.
alter policy "Enable insert for authenticated users only"
  on public.entries
  with check ((select auth.uid()) = user_id);

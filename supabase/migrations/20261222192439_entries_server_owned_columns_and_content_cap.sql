-- Two ways one member could degrade the feed for everyone, including the
-- logged-out homepage (get_public_feed returns entries from all users).
--
-- 1. `id` and `created_at` were client-writable. Both feeds order by
--    created_at, so an entry inserted with a date in 2099 sat at the top of
--    the public feed permanently.
--
--    Fixed with a column-level INSERT grant rather than a trigger, the same
--    tool the baseline uses for friendships.status: revoke the table-wide
--    grant (a column revoke cannot subtract from it), then grant exactly the
--    columns a client may supply. These are the seven publishEntry and
--    createStatusUpdateEntry send. A column added to `entries` later is
--    therefore NOT insertable from the client until it is added here — it
--    fails loudly with 42501 rather than silently opening up.
--
--    anon gets no INSERT back: it never had a policy that would let one
--    through, so the grant was dead weight.
--
--    UPDATE goes too. `entries` has no UPDATE policy and the app never
--    updates a post, so the table-wide grant did nothing — until the day an
--    "edit your review" policy is added, when it would have made id,
--    created_at and user_id client-writable again. That feature now has to
--    grant the columns it means to.
revoke insert, update on public.entries from anon, authenticated;
grant insert (
  user_id, anime_id, entry_type, content, rating_value, status_value,
  franchise_key
) on public.entries to authenticated;

-- 2. `content` was unbounded. A single 5 MB review made get_public_feed's
--    default page a 5.2 MB response for every logged-out visitor.
--
--    10,000 characters is roughly six times the longest review in production
--    when this was written (1,602), so it constrains abuse, not writing.
--    Counted in characters, not bytes, so it means the same thing in every
--    script.
alter table public.entries
  add constraint entries_content_length
  check (content is null or char_length(content) <= 10000);

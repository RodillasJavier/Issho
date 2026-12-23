-- Manga (#26). Manga rows live in the existing `anime` table, told apart by
-- `media_type`, rather than in a parallel set of tables: AniList itself models
-- both as one `Media` type in one id space, and `anilist_id` is this table's
-- external key. Sharing the table means entries, votes, comments, list rows
-- and every RLS policy already cover manga — no second FK on `entries`, no
-- duplicated friend-gate to keep in step.
--
-- Additive and backward compatible: the default makes every existing row (and
-- every insert from a client that predates this column) an anime, and
-- `get_public_feed()` with no arguments behaves exactly as before.

create type public.media_type as enum ('anime', 'manga');

alter table public.anime
  add column media_type public.media_type not null default 'anime',
  add column chapter_count integer,
  add column volume_count integer,
  -- ISO 3166-1 alpha-2, as AniList reports it. Manhwa (KR) and manhua (CN/TW)
  -- are filed as MANGA there, so this is the only thing that tells them apart.
  add column country_of_origin text;

-- The anon feed is capped (30 by default, 200 at most), so the anime/manga
-- split can't be a client-side filter there: a run of anime posts would leave
-- the manga site's public feed empty while manga posts sit just past the cap.
-- The signed-in feed has no limit of its own (only the API's row ceiling), so
-- `get_entries_with_counts` is left alone and filtered in the browser.
--
-- Dropped rather than replaced: a second overload would make the no-argument
-- call ambiguous. The return type is unchanged — still no user_id, still no
-- profiles join — and `media_filter` only narrows on public anime metadata, so
-- it exposes nothing the unfiltered feed didn't.
drop function public.get_public_feed(integer);

create function public.get_public_feed(
  limit_count integer default 30,
  media_filter public.media_type default null
)
returns table (
  id uuid, anime_id uuid, entry_type text, content text, created_at timestamptz,
  rating_value integer, status_value text, franchise_key bigint,
  likes_count bigint, dislikes_count bigint, comment_count bigint
)
language sql
stable
security definer
set search_path to 'public'
as $$
  select
    e.id, e.anime_id, e.entry_type::text, e.content, e.created_at,
    e.rating_value, e.status_value::text, e.franchise_key,
    coalesce(v.likes_count, 0) as likes_count,
    coalesce(v.dislikes_count, 0) as dislikes_count,
    coalesce(c.comment_count, 0) as comment_count
  from entries e
  join anime a on a.id = e.anime_id
  left join lateral (
    select
      sum(case when vt.vote = 1 then 1 else 0 end) as likes_count,
      sum(case when vt.vote = -1 then 1 else 0 end) as dislikes_count
    from votes vt
    where vt.entry_id = e.id
  ) v on true
  left join lateral (
    select count(*) as comment_count
    from comments cm
    where cm.entry_id = e.id
  ) c on true
  where media_filter is null or a.media_type = media_filter
  order by e.created_at desc
  limit least(greatest(limit_count, 1), 200);
$$;

-- Supabase default-grants EXECUTE on new functions in `public`, so the revoke
-- is what keeps a signed-in member from reading the whole site de-identified.
revoke all on function public.get_public_feed(integer, public.media_type)
  from public, authenticated;
grant execute on function public.get_public_feed(integer, public.media_type)
  to anon;

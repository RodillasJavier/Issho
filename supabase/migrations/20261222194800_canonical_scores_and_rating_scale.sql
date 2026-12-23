-- Ratings become canonical scores (1–100) and every user picks the scale they
-- see and enter them in (#78).
--
-- The three rating columns are RENAMED, not just rescaled. A tab still running
-- the old frontend would otherwise keep writing 1–10 values into a 1–100
-- column, where an 8 is a valid score that means something else entirely.
-- Against a renamed column that write errors instead.
--
-- Ship this together with the frontend that reads `score`: either one alone
-- breaks ratings.

-- #region Rating scale preference
create type public.rating_scale as enum (
  'stars_5', 'point_10', 'point_10_decimal', 'point_100'
);

-- The owner-only UPDATE policy on profiles already covers this column.
alter table public.profiles
  add column rating_scale public.rating_scale not null default 'point_10';
-- #endregion Rating scale preference

-- #region Canonical scores
-- Rescaled with ALTER ... USING rather than UPDATE: a table rewrite fires no
-- row triggers, so user_anime_entries.updated_at keeps its value and nobody's
-- "recently updated" order gets reshuffled.
alter table public.user_anime_entries
  drop constraint rating_range,
  alter column rating type integer using rating * 10;
alter table public.user_anime_entries rename column rating to score;
alter table public.user_anime_entries
  add constraint user_anime_entries_score_check
    check (score is null or (score >= 1 and score <= 100));

alter table public.user_franchise_entries
  drop constraint user_franchise_entries_rating_check,
  alter column rating type integer using rating * 10;
alter table public.user_franchise_entries rename column rating to score;
alter table public.user_franchise_entries
  add constraint user_franchise_entries_score_check
    check (score is null or (score >= 1 and score <= 100));

alter table public.entries
  drop constraint entries_rating_value_check,
  alter column rating_value type integer using rating_value * 10;
alter table public.entries rename column rating_value to score_value;
alter table public.entries
  add constraint entries_score_value_check
    check (score_value is null or (score_value >= 1 and score_value <= 100));
-- #endregion Canonical scores

-- #region Feed RPCs
-- All three return the renamed column, and a function's return type can't be
-- changed in place, so they are dropped and recreated. Bodies are otherwise
-- unchanged.
drop function public.get_entries_with_counts();
drop function public.get_public_feed(integer, public.media_type);
drop function public.get_public_entry(uuid);

-- Deliberately NOT security definer: it inherits the `entries` SELECT policy.
-- Making it definer would silently reopen global visibility.
create function public.get_entries_with_counts()
returns table (
  id uuid, anime_id uuid, user_id uuid, entry_type text, content text,
  created_at timestamptz, score_value integer, status_value text,
  franchise_key bigint, likes_count bigint, dislikes_count bigint,
  comment_count bigint, user_vote integer
)
language sql
stable
as $$
  select
    e.id, e.anime_id, e.user_id, e.entry_type, e.content, e.created_at,
    e.score_value, e.status_value, e.franchise_key,
    coalesce(v.likes_count, 0) as likes_count,
    coalesce(v.dislikes_count, 0) as dislikes_count,
    coalesce(c.comment_count, 0) as comment_count,
    v.user_vote
  from entries e
  left join lateral (
    select
      sum(case when vt.vote = 1 then 1 else 0 end) as likes_count,
      sum(case when vt.vote = -1 then 1 else 0 end) as dislikes_count,
      max(case when vt.user_id = auth.uid() then vt.vote end) as user_vote
    from votes vt
    where vt.entry_id = e.id
  ) v on true
  left join lateral (
    select count(*) as comment_count
    from comments cm
    where cm.entry_id = e.id
  ) c on true
  order by e.created_at desc;
$$;

-- The logged-out RPCs. Their return types structurally OMIT user_id, so an
-- author's identity never leaves the database.
create function public.get_public_feed(
  limit_count integer default 30,
  media_filter public.media_type default null
)
returns table (
  id uuid, anime_id uuid, entry_type text, content text, created_at timestamptz,
  score_value integer, status_value text, franchise_key bigint,
  likes_count bigint, dislikes_count bigint, comment_count bigint
)
language sql
stable
security definer
set search_path to 'public'
as $$
  select
    e.id, e.anime_id, e.entry_type::text, e.content, e.created_at,
    e.score_value, e.status_value::text, e.franchise_key,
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

create function public.get_public_entry(e_id uuid)
returns table (
  id uuid, anime_id uuid, entry_type text, content text, created_at timestamptz,
  score_value integer, status_value text, franchise_key bigint,
  likes_count bigint, dislikes_count bigint, comment_count bigint
)
language sql
stable
security definer
set search_path to 'public'
as $$
  select
    e.id, e.anime_id, e.entry_type::text, e.content, e.created_at,
    e.score_value, e.status_value::text, e.franchise_key,
    coalesce(v.likes_count, 0) as likes_count,
    coalesce(v.dislikes_count, 0) as dislikes_count,
    coalesce(c.comment_count, 0) as comment_count
  from entries e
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
  where e.id = e_id;
$$;

-- anon only: dropping the functions dropped these too, and Supabase's default
-- privileges hand EXECUTE straight back to `authenticated` on recreate.
revoke all on function public.get_public_feed(integer, public.media_type)
  from public, authenticated;
revoke all on function public.get_public_entry(uuid) from public, authenticated;
grant execute on function public.get_public_feed(integer, public.media_type)
  to anon;
grant execute on function public.get_public_entry(uuid) to anon;
-- #endregion Feed RPCs

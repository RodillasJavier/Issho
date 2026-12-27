-- Pick a franchise's title and art from its lead season (#98).
--
-- The view only recognised format 'TV', so a streaming-first show (ONA) or a
-- short-episode one (TV_SHORT) was headlined by whichever later season did
-- air on TV: "SAKAMOTO DAYS Season 2" for SAKAMOTO DAYS. All three are
-- formats a show's main seasons come in, so all three now qualify, earliest
-- first. Mirrors franchiseLeadMember() in src/utils/franchise.ts; keep the
-- two in step.
--
-- Columns, order and types are unchanged, so CREATE OR REPLACE accepts it and
-- the existing grants carry over. security_invoker is restated because a
-- replace resets the view's options to the ones it is given. Without it the
-- view would run as its owner and bypass anime's RLS.

create or replace view public.franchises
with (security_invoker = true)
as
  select
    franchise_key as anilist_root_id,
    max(franchise_title) as title,
    (array_agg(name order by lead_rank))[1] as display_title,
    count(*)::integer as member_count,
    min(year) as first_year,
    max(year) as last_year,
    -- The next best member's when the lead season has none.
    (array_agg(cover_image_url order by lead_rank) filter (where cover_image_url is not null))[1] as cover_image_url,
    (array_agg(banner_image_url order by lead_rank) filter (where banner_image_url is not null))[1] as banner_image_url
  from (
    -- Columns named rather than a.*, which would make the view depend on every
    -- column of `anime` and block dropping any of them.
    select
      franchise_key, franchise_title, name, year,
      cover_image_url, banner_image_url,
      row_number() over (
        partition by franchise_key
        order by
          (coalesce(format, '') in ('TV', 'TV_SHORT', 'ONA')) desc,
          year,
          -- A same-year ONA beside a TV season is usually a promo short.
          (coalesce(format, '') = 'TV') desc,
          length(name),
          name
      ) as lead_rank
    from public.anime
    where franchise_key is not null
  ) ranked
  group by franchise_key;

-- Restated so the file says what a role may do; see the baseline for why the
-- revoke is the part that matters.
revoke all on public.franchises from anon, authenticated;
grant select on public.franchises to anon, authenticated;

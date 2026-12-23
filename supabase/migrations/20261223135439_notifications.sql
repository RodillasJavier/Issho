-- In-app notifications (#48): a like or comment on your entry, a reply to
-- your comment, a friend request, a friend request accepted.
--
-- The rows are written by triggers on the source tables, never by a client.
-- A client INSERT grant would let anyone write "X liked your review" into
-- anyone's list, so there is none: `authenticated` may read its own rows and
-- set `read_at` on them, and that is all. `anon` gets nothing.
--
-- Every source key cascades. That is the undo rule — un-like, delete a
-- comment, cancel or dismiss a request, and the notification goes with the
-- row it was about, with no cleanup code to forget.

-- #region Table
create type public.notification_type as enum (
  'entry_like',
  'entry_comment',
  'comment_reply',
  'friend_request',
  'friend_accepted'
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  actor_id uuid not null references public.profiles (id) on delete cascade,
  type public.notification_type not null,
  entry_id uuid references public.entries (id) on delete cascade,
  vote_id uuid references public.votes (id) on delete cascade,
  comment_id uuid references public.comments (id) on delete cascade,
  friendship_id uuid references public.friendships (id) on delete cascade,
  constraint notifications_no_self check (recipient_id <> actor_id),
  -- Each type names the row it is about, so the cascade above always has
  -- something to hang off.
  constraint notifications_source_matches_type check (
    case type
      when 'entry_like' then vote_id is not null and entry_id is not null
      when 'entry_comment' then comment_id is not null and entry_id is not null
      when 'comment_reply' then comment_id is not null and entry_id is not null
      else friendship_id is not null
    end
  ),
  -- One notification per like, one per (comment, recipient), one of each
  -- kind per friendship. The triggers never set out to write a second one;
  -- these are the backstop, and they index the cascades from each source.
  constraint notifications_vote_unique unique (vote_id),
  constraint notifications_comment_recipient_unique
    unique (comment_id, recipient_id),
  constraint notifications_friendship_type_unique unique (friendship_id, type)
);

create index notifications_recipient_created_idx
  on public.notifications (recipient_id, created_at desc);
create index notifications_recipient_unread_idx
  on public.notifications (recipient_id) where read_at is null;
-- Cascade lookups not already covered by a unique constraint's leading column.
create index notifications_actor_idx on public.notifications (actor_id);
create index notifications_entry_idx on public.notifications (entry_id);
-- #endregion Table

-- #region Trigger functions
-- All SECURITY DEFINER: the actor has no INSERT privilege on notifications,
-- by design. `search_path = ''` with every name qualified, so nothing a
-- caller puts on their own path can be picked up instead.

-- A like notifies the entry's author. A dislike never does. An update covers
-- the flip in either direction (castTableVote updates the row on a flip and
-- deletes it on an un-vote; the delete is handled by the cascade).
create or replace function public.notify_entry_vote()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  entry_author uuid;
begin
  if tg_op = 'UPDATE' then
    if new.vote is not distinct from old.vote
       and new.entry_id is not distinct from old.entry_id
       and new.user_id is not distinct from old.user_id then
      return null;
    end if;
    delete from public.notifications where vote_id = new.id;
  end if;

  if new.vote = 1 then
    select e.user_id into entry_author
    from public.entries e
    where e.id = new.entry_id;

    if entry_author is not null and entry_author <> new.user_id then
      insert into public.notifications
        (recipient_id, actor_id, type, entry_id, vote_id)
      values
        (entry_author, new.user_id, 'entry_like', new.entry_id, new.id)
      on conflict do nothing;
    end if;
  end if;

  return null;
end;
$$;

-- A comment notifies the entry's author; a reply notifies the author of the
-- comment it answers. Nobody is told about their own comment, and one person
-- never gets two rows for one comment (a reply to the entry author's own
-- comment is just a reply).
--
-- The parent comment's author is only told while they can still see the
-- entry — they are its author, or an accepted friend of its author. Without
-- that, someone who has since been unfriended would learn who is commenting
-- on an entry they can no longer open. `can_view_user` cannot be reused for
-- this: it reads auth.uid(), which here is the commenter, not the recipient.
create or replace function public.notify_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  entry_author uuid;
  parent_author uuid;
begin
  select e.user_id into entry_author
  from public.entries e
  where e.id = new.entry_id;

  if new.parent_comment_id is not null then
    -- Same entry only: nothing else ties a reply to its parent's entry, and
    -- a parent from elsewhere would name an entry its author never wrote on.
    select c.user_id into parent_author
    from public.comments c
    where c.id = new.parent_comment_id
      and c.entry_id = new.entry_id;

    if parent_author is not null
       and parent_author <> new.user_id
       and (
         parent_author = entry_author
         or exists (
           select 1
           from public.friendships f
           where f.status = 'accepted'
             and ((f.requester_id = parent_author and f.addressee_id = entry_author)
               or (f.addressee_id = parent_author and f.requester_id = entry_author))
         )
       ) then
      insert into public.notifications
        (recipient_id, actor_id, type, entry_id, comment_id)
      values
        (parent_author, new.user_id, 'comment_reply', new.entry_id, new.id)
      on conflict do nothing;
    end if;
  end if;

  if entry_author is not null
     and entry_author <> new.user_id
     and entry_author is distinct from parent_author then
    insert into public.notifications
      (recipient_id, actor_id, type, entry_id, comment_id)
    values
      (entry_author, new.user_id, 'entry_comment', new.entry_id, new.id)
    on conflict do nothing;
  end if;

  return null;
end;
$$;

-- A new pending request notifies the addressee. Accepting it swaps that row
-- for a "accepted" one going the other way: the request has been dealt with,
-- so it stops being news to the person who dealt with it.
create or replace function public.notify_friendship()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status = 'pending' then
      insert into public.notifications
        (recipient_id, actor_id, type, friendship_id)
      values
        (new.addressee_id, new.requester_id, 'friend_request', new.id)
      on conflict do nothing;
    end if;
  elsif new.status = 'accepted' and old.status is distinct from 'accepted' then
    delete from public.notifications
    where friendship_id = new.id and type = 'friend_request';

    insert into public.notifications
      (recipient_id, actor_id, type, friendship_id)
    values
      (new.requester_id, new.addressee_id, 'friend_accepted', new.id)
    on conflict do nothing;
  end if;

  return null;
end;
$$;

-- Trigger functions cannot be called directly, but nothing is gained by
-- leaving execute lying around on a definer function either.
revoke all on function public.notify_entry_vote() from public, anon, authenticated;
revoke all on function public.notify_comment() from public, anon, authenticated;
revoke all on function public.notify_friendship() from public, anon, authenticated;
-- #endregion Trigger functions

-- #region Triggers
create trigger votes_notify_trigger
  after insert or update on public.votes
  for each row execute function public.notify_entry_vote();

create trigger comments_notify_trigger
  after insert on public.comments
  for each row execute function public.notify_comment();

create trigger friendships_notify_trigger
  after insert or update of status on public.friendships
  for each row execute function public.notify_friendship();
-- #endregion Triggers

-- #region Privileges and row level security
-- Supabase's default privileges hand anon/authenticated ALL on every new
-- object in `public`, so a bare `grant select` restricts nothing. Take it
-- all back first, then give out exactly two things. The column-level UPDATE
-- matters: a table-wide one would let a recipient rewrite `actor_id` or
-- `type` on their own rows.
revoke all on table public.notifications from public, anon, authenticated;
grant select on table public.notifications to authenticated;
grant update (read_at) on table public.notifications to authenticated;

alter table public.notifications enable row level security;

create policy "Notifications are visible to their recipient"
  on public.notifications for select to authenticated
  using (recipient_id = (select auth.uid()));

create policy "Recipients can mark their notifications read"
  on public.notifications for update to authenticated
  using (recipient_id = (select auth.uid()))
  with check (recipient_id = (select auth.uid()));
-- #endregion Privileges and row level security

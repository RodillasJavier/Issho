/**
 * 
 * src/types/database.types.ts

 * Database-related TypeScript types and interfaces.
 */

/** The scale a user reads and enters ratings in. See constants/ratingScale.ts */
export type RatingScale =
  | "stars_5"
  | "point_10"
  | "point_10_decimal"
  | "point_100";

export type EntryType = "review" | "rating" | "status_update";
export type AnimeStatus = "not_started" | "watching" | "completed" | "dropped";
export type NotificationType =
  | "entry_like"
  | "entry_comment"
  | "comment_reply"
  | "friend_request"
  | "friend_accepted";

/**
 * Which of Issho's two sites a row belongs to. Manga shares the `anime` table
 * (see the media_type migration), so this is what keeps the two apart.
 */
export type MediaType = "anime" | "manga";

export interface Anime {
  id: string;
  created_at: string;
  updated_at: string;
  name: string;
  name_japanese: string | null; // Romanized or Japanese title
  description: string | null;
  episode_count: number | null;
  cover_image_url: string | null;
  year: number | null;
  external_id: number | null; // Legacy MAL ID (superseded by anilist_id/mal_id)
  genres: string | null;
  status: string | null; // "Finished Airing", "Currently Airing", etc.
  mal_url: string | null;
  anilist_id: number | null; // AniList media ID (external key going forward)
  mal_id: number | null; // MyAnimeList ID, preserved from external_id
  format: string | null; // AniList MediaFormat: TV, MOVIE, OVA, ... or MANGA, ONE_SHOT
  anilist_url: string | null;
  franchise_key: number | null; // AniList ID of the franchise's backbone root
  franchise_title: string | null; // Denormalized root title for grouped display
  banner_image_url: string | null; // Wide AniList banner art (null for many titles)
  media_type: MediaType; // "manga" rows are flat: no franchise_key, no episodes
  chapter_count: number | null; // Manga only; null while still publishing
  volume_count: number | null; // Manga only; null while still publishing
  country_of_origin: string | null; // ISO alpha-2 from AniList: JP, KR, CN, ...
}

export interface AnimeInsert {
  name: string;
  name_japanese?: string | null;
  external_id?: number | null;
  cover_image_url?: string | null;
  description?: string | null;
  episode_count?: number | null;
  year?: number | null;
  genres?: string | null;
  status?: string | null;
  mal_url?: string | null;
  anilist_id?: number | null;
  mal_id?: number | null;
  format?: string | null;
  anilist_url?: string | null;
  franchise_key?: number | null;
  franchise_title?: string | null;
  banner_image_url?: string | null;
  media_type?: MediaType;
  chapter_count?: number | null;
  volume_count?: number | null;
  country_of_origin?: string | null;
}

/**
 * A row of the `franchises` view — one per sequel/prequel chain, derived from
 * anime.franchise_key. Read-only: there is no table behind it.
 */
export interface Franchise {
  anilist_root_id: number; // AniList id of the chain root; the /series/:key value
  title: string | null; // The root's own title (often an OVA — a poor headline)
  display_title: string | null; // Lead season's title (see franchiseLeadMember) — what the UI shows
  member_count: number;
  first_year: number | null;
  last_year: number | null;
  cover_image_url: string | null; // Lead season's art, matching display_title
  banner_image_url: string | null;
}

export interface Entry {
  id: string;
  created_at: string;
  content: string | null;
  anime_id: string;
  entry_type: EntryType;
  user_id: string;
  score_value: number | null; // Canonical 1-100; format with utils/score.ts
  status_value: AnimeStatus | null; // For "status_update" entries
  franchise_key: number | null; // Set when the entry is about a whole series
  anime?: Anime; // When joined (the anchor season for series entries)
  franchise?: Franchise; // When joined, on series entries only
  profile?: Profile; // When joined
  likes_count?: number; // When aggregated
  dislikes_count?: number; // When aggregated
  comment_count?: number; // When aggregated
  user_vote?: number | null; // Current user's vote on this entry: 1, -1, or null
}

/**
 * An entry as served to logged-out visitors by the get_public_feed /
 * get_public_entry RPCs. The author's identity is absent from the data
 * itself — not merely withheld by the UI — so there is nothing to un-hide.
 */
export type PublicEntry = Omit<Entry, "user_id" | "profile" | "user_vote">;

/**
 * Narrows Entry | PublicEntry — the one place that knows how to tell them
 * apart. Declared against Entry (not PublicEntry) so narrowing works both
 * ways: PublicEntry's fields are a subset of Entry's, so Entry is
 * structurally assignable to PublicEntry, which breaks the "false" branch
 * if the predicate targets PublicEntry instead.
 */
export const hasAuthor = (entry: Entry | PublicEntry): entry is Entry =>
  "user_id" in entry;

export interface Vote {
  id: string;
  created_at: string;
  entry_id: string;
  user_id: string;
  vote: number; // -1 or 1
}

export interface Comment {
  id: string;
  created_at: string;
  entry_id: string;
  user_id: string;
  parent_comment_id: string | null;
  content: string;
  profile?: Profile; // When joined
  is_spoiler: boolean;
  likes_count?: number; // When aggregated
  dislikes_count?: number; // When aggregated
  user_vote?: number | null; // Current user's vote on this comment: 1, -1, or null
}

export interface UserAnimeEntry {
  id: string;
  created_at: string;
  user_id: string;
  anime_id: string;
  status: AnimeStatus;
  score: number | null; // Canonical 1-100; format with utils/score.ts
  review: string | null;
  updated_at: string;
  anime?: Anime; // When joined
}

export interface UserFranchiseEntry {
  id: string;
  created_at: string;
  user_id: string;
  franchise_key: number; // Matches anime.franchise_key
  status: AnimeStatus;
  score: number | null; // Canonical 1-100; format with utils/score.ts
  review: string | null;
  updated_at: string;
}

export interface Profile {
  id: string;
  username: string;
  avatar_url: string | null;
  bio: string | null;
  rating_scale: RatingScale;
  created_at: string;
  updated_at: string;
}

export interface ProfileUpdate {
  username?: string;
  bio?: string;
  avatar_url?: string | null;
  rating_scale?: RatingScale;
}

export type FriendshipStatus = "pending" | "accepted" | "rejected";

export interface Friendship {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: FriendshipStatus;
  created_at: string;
  updated_at: string;

  // When joined with profiles
  requester?: Profile;
  addressee?: Profile;
}

export interface FriendshipStatusInfo {
  friendship: Friendship | null;
  isFriend: boolean;
  isPending: boolean;
  isRequester: boolean; // true if current user sent the request
  isAddressee: boolean; // true if current user received the request
}

/**
 * One thing that happened to the viewer: a like or comment on their entry, a
 * reply to their comment, a friend request, or one of theirs being accepted.
 * Written by database triggers, never by the client. Exactly one of the
 * source keys is what the row is "about"; all of them cascade, so undoing the
 * action deletes the notification.
 */
export interface Notification {
  id: string;
  created_at: string;
  read_at: string | null;
  recipient_id: string;
  actor_id: string;
  type: NotificationType;
  entry_id: string | null;
  vote_id: string | null;
  comment_id: string | null;
  friendship_id: string | null;

  // When joined. Each is null when RLS hides the row from the viewer.
  actor?: Pick<Profile, "id" | "username" | "avatar_url"> | null;
  entry?:
    | (Pick<Entry, "id" | "entry_type" | "franchise_key"> & {
        anime?: Pick<Anime, "id" | "name" | "franchise_title"> | null;
        franchise?: Pick<Franchise, "display_title">;
      })
    | null;
  comment?: Pick<Comment, "id" | "content" | "is_spoiler"> | null;
}

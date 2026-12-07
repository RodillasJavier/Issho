/**
 * src/components/EntryAuthorAvatar.tsx
 *
 * An entry author's avatar, or the anonymous "?" disc on the public feed,
 * whose entries carry no author at all.
 */
import {
  hasAuthor,
  type Entry,
  type PublicEntry,
} from "../types/database.types";
import { UserAvatar } from "./UserAvatar";

interface EntryAuthorAvatarProps {
  entry: Entry | PublicEntry;
  size: "xs" | "sm";
}

export const EntryAuthorAvatar = ({ entry, size }: EntryAuthorAvatarProps) =>
  hasAuthor(entry) ? (
    <UserAvatar
      username={entry.profile?.username ?? "?"}
      avatarUrl={entry.profile?.avatar_url ?? null}
      size={size}
      linkToProfile={false}
    />
  ) : (
    <UserAvatar username="" avatarUrl={null} size={size} anonymous />
  );

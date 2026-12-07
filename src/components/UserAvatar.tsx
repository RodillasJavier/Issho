/**
 * src/components/UserAvatar.tsx
 *
 * Component for displaying a user's avatar (profile picture) with fallback.
 */
import { Link } from "react-router";

// #region Types & Constants

interface UserAvatarProps {
  username: string;
  avatarUrl: string | null;
  size?: "xs" | "sm" | "md" | "lg" | "profile";
  linkToProfile?: boolean;
  /** A de-identified author (the public feed): a neutral "?" disc. */
  anonymous?: boolean;
}

const sizeClasses = {
  xs: "w-5 h-5 text-xs",
  sm: "w-8 h-8 text-sm",
  md: "w-10 h-10 text-base",
  lg: "w-24 h-24 text-5xl",
  profile: "w-16 h-16 md:w-24 md:h-24 text-2xl md:text-5xl", // Responsive: smaller on mobile, larger on desktop
};

// #endregion Types & Constants

// #region Component Logic
export const UserAvatar = ({
  username,
  avatarUrl,
  size = "md",
  linkToProfile = true,
  anonymous = false,
}: UserAvatarProps) => {
  const sizeClass = sizeClasses[size];

  if (anonymous) {
    return (
      <div
        className={`${sizeClass} flex shrink-0 items-center justify-center rounded-full bg-neutral-700 text-neutral-300`}
      >
        ?
      </div>
    );
  }

  if (!username) return null;

  const initial = username[0].toUpperCase();

  const avatarElement = (
    <div
      className={`${sizeClass} rounded-full flex items-center justify-center overflow-hidden bg-gradient-to-br from-rose-400 to-rose-600 flex-shrink-0`}
    >
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt={username}
          className="w-full h-full object-cover"
        />
      ) : (
        <span className="font-semibold text-white">{initial}</span>
      )}
    </div>
  );

  // #endregion Component Logic

  // #region Render

  if (linkToProfile) {
    return (
      <Link to={`/profile/${username}`} className="hover:opacity-80 transition">
        {avatarElement}
      </Link>
    );
  }

  return avatarElement;
};

// #endregion Render

/**
 * src/components/Navbar.tsx
 *
 * Floating pill navigation. The centre cluster keeps its items icon-only until
 * one is active or the navbar as a whole is hovered (the wider hover region
 * avoids flicker when the cursor overshoots a button), which is what lets
 * four destinations and the search box sit in a bar this narrow. While the
 * search is in use every label folds back to its icon to make room for it.
 * The account menu on the right owns profile, settings, and sign out; the
 * notification bell sits beside it for signed-in visitors. The wordmark on
 * the left switches between the anime and manga sites.
 *
 * Search is reachable from every page: ⌘K / Ctrl K, or "/" when not typing,
 * focuses the navbar box (or opens the full-screen sheet on phones).
 */
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookmarkIcon,
  LayoutGridIcon,
  LogOutIcon,
  MenuIcon,
  PenLineIcon,
  RssIcon,
  SearchIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { useMediaMode } from "../hooks/useMediaMode";
import { MEDIA_COPY } from "../constants/mediaCopy";
import { useNavigationKey } from "../hooks/useNavigationKey";
import { getProfileById, profileQueryKey } from "../services/supabase/profiles";
import { AccountMenu } from "./AccountMenu";
import { NotificationBell } from "./NotificationBell";
import { SiteSwitcher } from "./SiteSwitcher";
import { NavSearch } from "./NavSearch";
import { MobileSearchSheet } from "./MobileSearchSheet";
import { SEARCH_PAGE_INPUT_ID } from "../constants/search";
import { cn, control, focusRing, radius, surface } from "../styles/tokens";

/** `signedOut` renders as a sign-in prompt. `pending` (signed in, but the
 * profile that would supply the destination hasn't loaded yet) renders as an
 * inert placeholder instead — NOT a sign-in link, since sending an
 * already-authenticated visitor to /signin would just bounce them back to
 * "/" via useRedirectIfAuthenticated with no explanation. */
type NavItemState =
  | { kind: "ready"; to: string }
  | { kind: "pending" }
  | { kind: "signedOut" };

interface NavItem {
  label: string;
  icon: LucideIcon;
  /** Exact-match only, so a sub-route doesn't light the parent up too. */
  end?: boolean;
  /** Keeps the item unlit although its path matches: Browse, on /search with
   * something typed, where the search box is what's lit instead. */
  unlit?: boolean;
  state: NavItemState;
}

/** Active and resting treatments, shared by the desktop pill and mobile sheet. */
const navItemActive = "text-accent-text-hover bg-white/5";
const navItemResting =
  "border-transparent text-content-muted hover:bg-white/3 hover:text-content";

/** Desktop pill content — icon plus a label that unfurls on hover/focus of
 * the group, or stays unfurled while `active`. While focus is in the search
 * (the `data-nav-search` slot) every label, even the active one, folds back
 * to its icon to make room — `!` so it beats the hover/active states. Hover
 * leaves them folded below `lg`, and below `xl` on search results, where the
 * box stays open: there isn't room for four labels (each has a tooltip). */
const DesktopNavLabel = ({
  icon: Icon,
  label,
  active,
}: {
  icon: LucideIcon;
  label: string;
  active: boolean;
}) => (
  <>
    <Icon aria-hidden className="h-4 w-4 shrink-0" />
    <span
      className={cn(
        "overflow-hidden whitespace-nowrap transition-all duration-300 ease-out",
        active
          ? "ml-1.5 max-w-22.5 opacity-100"
          : "max-w-0 opacity-0 lg:group-hover/nav:ml-1.5 lg:group-hover/nav:max-w-22.5 lg:group-hover/nav:opacity-100 group-focus-within/navitem:ml-1.5 group-focus-within/navitem:max-w-22.5 group-focus-within/navitem:opacity-100",
        "group-has-[[data-nav-search]:focus-within]/nav:ml-0! group-has-[[data-nav-search]:focus-within]/nav:max-w-0! group-has-[[data-nav-search]:focus-within]/nav:opacity-0!",
        "max-xl:group-has-[[data-nav-search=results]]/nav:ml-0! max-xl:group-has-[[data-nav-search=results]]/nav:max-w-0! max-xl:group-has-[[data-nav-search=results]]/nav:opacity-0!"
      )}
    >
      {label}
    </span>
  </>
);

/** Pressing an item would take focus out of the search box, which shrinks and
 * slides the item out from under the pointer before the click lands. So the
 * press leaves focus alone, and the click is what closes the search. */
const desktopItemProps = {
  className: "group/navitem",
  onMouseDown: (event: MouseEvent) => event.preventDefault(),
  onClick: () => {
    const focused = document.activeElement;
    if (focused instanceof HTMLInputElement) focused.blur();
  },
};

/** Renders a `signedOut` or `pending` item: a sign-in prompt for the former,
 * an inert placeholder for the latter — see NavItemState's doc comment.
 * A plain element rather than a route-matching NavLink either way, since
 * neither state has a real destination to track as active. */
const InertNavItem = ({
  item,
  variant,
  kind,
  onNavigate,
}: {
  item: NavItem;
  variant: "desktop" | "mobile";
  kind: "pending" | "signedOut";
  onNavigate?: () => void;
}) => {
  const Icon = item.icon;
  const pendingClassName = kind === "pending" && "cursor-default opacity-50";

  const content =
    variant === "mobile" ? (
      <>
        <Icon aria-hidden className="h-4 w-4 shrink-0" />
        {item.label}
      </>
    ) : (
      <DesktopNavLabel icon={Icon} label={item.label} active={false} />
    );

  const className = cn(
    variant === "mobile"
      ? cn(
          "flex items-center gap-2.5 rounded-2xl border px-4 py-2.5 transition-colors",
          focusRing,
          "border-transparent text-content-muted hover:bg-line-subtle hover:text-content"
        )
      : cn(
          "flex h-10 items-center overflow-hidden px-3.5",
          "font-medium text-sm transition-all duration-200",
          radius.pill,
          focusRing,
          navItemResting
        ),
    pendingClassName
  );

  if (kind === "pending") {
    return (
      <li {...(variant === "desktop" && desktopItemProps)}>
        <span aria-disabled="true" title={item.label} className={className}>
          {content}
        </span>
      </li>
    );
  }

  return (
    <li {...(variant === "desktop" && desktopItemProps)}>
      <Link
        to="/signin"
        title={item.label}
        onClick={onNavigate}
        className={className}
      >
        {content}
      </Link>
    </li>
  );
};

/** One nav destination, rendered either as a desktop icon-that-unfurls pill
 * item or a mobile icon+label row. Both variants share the same data and
 * active-state logic, so a new item or a restyle only happens in one place. */
const NavItemLink = ({
  item,
  variant,
  onNavigate,
}: {
  item: NavItem;
  variant: "desktop" | "mobile";
  onNavigate?: () => void;
}) => {
  if (item.state.kind !== "ready") {
    return (
      <InertNavItem
        item={item}
        variant={variant}
        kind={item.state.kind}
        onNavigate={onNavigate}
      />
    );
  }

  const Icon = item.icon;
  const to = item.state.to;
  const isLit = (isActive: boolean) => isActive && !item.unlit;
  // NavLink's own "page" when undefined.
  const ariaCurrent = item.unlit ? false : undefined;

  if (variant === "mobile") {
    const restingClassName = cn(
      "flex items-center gap-2.5 rounded-2xl border px-4 py-2.5 transition-colors",
      focusRing,
      "border-transparent text-content-muted hover:bg-line-subtle hover:text-content"
    );

    return (
      <li>
        <NavLink
          to={to}
          end={item.end}
          onClick={onNavigate}
          aria-current={ariaCurrent}
          className={({ isActive }) =>
            cn(
              "flex items-center gap-2.5 rounded-2xl border px-4 py-2.5 transition-colors",
              focusRing,
              isLit(isActive) ? navItemActive : restingClassName
            )
          }
        >
          <Icon aria-hidden className="h-4 w-4 shrink-0" />
          {item.label}
        </NavLink>
      </li>
    );
  }

  return (
    <li {...desktopItemProps}>
      <NavLink
        to={to}
        end={item.end}
        title={item.label}
        aria-current={ariaCurrent}
        className={({ isActive }) =>
          cn(
            "flex h-10 items-center overflow-hidden px-3.5",
            "font-medium text-sm transition-all duration-200",
            radius.pill,
            focusRing,
            isLit(isActive) ? navItemActive : navItemResting
          )
        }
      >
        {({ isActive }) => (
          <DesktopNavLabel
            icon={Icon}
            label={item.label}
            active={isLit(isActive)}
          />
        )}
      </NavLink>
    </li>
  );
};

interface NavbarProps {
  /** Set on the sign-in/sign-up/forgot-password/reset-password pages: forces
   * the signed-out chrome regardless of actual auth state, so the account
   * menu's sign-out is never reachable there. It's not just cosmetic — a
   * password-reset link signs the visitor into a one-time recovery session,
   * and reaching sign-out from the navbar mid-flow would end that session
   * before the new password is submitted. Also skips the profile fetch,
   * which these pages never render anything from. */
  authPage?: boolean;
}

export const Navbar = ({ authPage = false }: NavbarProps = {}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const desktopSearchRef = useRef<HTMLInputElement>(null);
  const { pathname, search } = useLocation();
  const onSearchPage = pathname === "/search";
  const showsResults =
    onSearchPage && !!new URLSearchParams(search).get("q")?.trim();
  const { mode } = useMediaMode();
  const { noun } = MEDIA_COPY[mode];

  // Going somewhere (a result, See all, Back) closes the mobile search sheet;
  // the page rewriting its own query string doesn't (see useNavigationKey).
  const navigationKey = useNavigationKey();
  const [seenNavigationKey, setSeenNavigationKey] = useState(navigationKey);
  if (navigationKey !== seenNavigationKey) {
    setSeenNavigationKey(navigationKey);
    setMobileSearchOpen(false);
  }
  const { user: sessionUser, signOut, initializing } = useAuth();
  const user = authPage ? null : sessionUser;
  // Auth pages render the signed-out navbar on purpose and never wait. Anywhere
  // else, "no user yet" is indistinguishable from "signed out" until the
  // session resolves, and guessing signed-out puts a Sign In link in the corner
  // of every page for the split second before it swaps to the account menu.
  const authPending = !authPage && initializing;

  const { data: profile } = useQuery({
    queryKey: profileQueryKey(user?.id),
    queryFn: () => getProfileById(user!.id),
    enabled: !!user?.id,
  });

  // My List needs a username to link to its real destination.
  const myListState = (): NavItemState => {
    if (authPending) return { kind: "pending" };
    if (!user) return { kind: "signedOut" };
    if (!profile) return { kind: "pending" };
    return { kind: "ready", to: `/profile/${profile.username}` };
  };

  const navItems: NavItem[] = [
    {
      label: "Feed",
      state: { kind: "ready", to: "/" },
      icon: RssIcon,
      end: true,
    },
    {
      label: "Post",
      state: { kind: "ready", to: "/entry/create" },
      icon: PenLineIcon,
    },
    {
      label: "Browse",
      state: { kind: "ready", to: "/search" },
      icon: LayoutGridIcon,
      unlit: showsResults,
    },
    {
      label: "My List",
      state: myListState(),
      icon: BookmarkIcon,
      end: true,
    },
  ];

  // ⌘K / Ctrl K anywhere, or "/" when not already typing, jumps to search:
  // the navbar box on desktop, the /search page's own box on a phone there,
  // else the full-screen sheet.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const commandK =
        (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k";
      const slash =
        event.key === "/" &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !isTypingTarget(event.target);
      if (!commandK && !slash) return;
      // A modal owns the keyboard: focusing the navbar box behind its overlay
      // would have the viewer typing blind (and their Esc would close both).
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;

      event.preventDefault();
      const desktop = desktopSearchRef.current;
      const pageInput = document.getElementById(SEARCH_PAGE_INPUT_ID);
      if (desktop && desktop.offsetParent !== null) {
        desktop.focus();
        desktop.select();
      } else if (pageInput && pageInput.offsetParent !== null) {
        pageInput.focus();
      } else {
        setMobileOpen(false);
        setMobileSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // #region Render

  return (
    <div className="fixed inset-x-0 top-2 z-40 sm:top-4">
      {/* Same box as AppShell's page container (and the footer's), so the
          bar's edges line up with the content below at every breakpoint. */}
      <div className="container mx-auto px-4">
        {/* Plain flex row on phones; the three-column grid that centres the
            nav pill only earns its keep once that pill is visible at md. */}
        <nav
          aria-label="Main"
          className={cn(
            "group/nav flex h-12 items-center justify-between px-2.5",
            "sm:h-14 sm:px-3.5 md:grid md:grid-cols-[1fr_auto_1fr]",
            "border border-line bg-field/80 backdrop-blur-xl",
            "shadow-[0_12px_26px_rgba(0,0,0,0.55)]",
            radius.pill
          )}
        >
          {/* Left side of the navbar — the wordmark, which is also the
              anime/manga site switch. The Feed pill item is the way home. */}
          <SiteSwitcher />

          {/* Middle Column — labels unfurl on hover of the group, or when active */}
          <ul
            className={cn(
              "hidden h-12 items-center gap-1 justify-self-center p-1.5 md:flex"
            )}
          >
            {navItems.map((item) => (
              <NavItemLink key={item.label} item={item} variant="desktop" />
            ))}
            <li>
              <NavSearch inputRef={desktopSearchRef} />
            </li>
          </ul>

          {/* Right side of the navbar */}
          <div className="flex shrink-0 items-center justify-end gap-1.5 justify-self-end pr-0.5 sm:gap-2 sm:pr-1.5">
            {/* /search has its own box on phones, so no sheet there. */}
            {!onSearchPage && (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  setMobileSearchOpen(true);
                }}
                aria-label={`Search ${noun}`}
                className={cn(
                  "flex h-9 w-9 cursor-pointer items-center justify-center md:hidden",
                  control.variant.secondaryTranslucent,
                  radius.pill,
                  focusRing
                )}
              >
                <SearchIcon aria-hidden className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((value) => !value)}
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
              className={cn(
                "flex h-9 w-9 cursor-pointer items-center justify-center md:hidden",
                control.variant.secondaryTranslucent,
                radius.pill,
                focusRing
              )}
            >
              {mobileOpen ? (
                <XIcon aria-hidden className="h-4 w-4" />
              ) : (
                <MenuIcon aria-hidden className="h-4 w-4" />
              )}
            </button>

            {authPending ? (
              // Same inert-placeholder treatment as a `pending` nav item, sized
              // to the account trigger it becomes.
              <div
                aria-hidden
                className={cn(
                  "h-9 w-9 opacity-50",
                  control.variant.secondaryTranslucent,
                  radius.pill
                )}
              />
            ) : user ? (
              profile ? (
                <>
                  <NotificationBell username={profile.username} />
                  <AccountMenu
                    username={profile.username}
                    avatarUrl={profile.avatar_url}
                  />
                </>
              ) : (
                // Profile hasn't resolved yet (or the row is missing) — keep
                // sign-out reachable rather than showing nothing while the
                // full account menu waits on it.
                <button
                  type="button"
                  onClick={() => signOut()}
                  aria-label="Sign out"
                  className={cn(
                    "flex h-9 w-9 cursor-pointer items-center justify-center",
                    control.variant.secondaryTranslucent,
                    radius.pill,
                    focusRing
                  )}
                >
                  <LogOutIcon aria-hidden className="h-4 w-4" />
                </button>
              )
            ) : (
              <div className="flex items-center gap-1 sm:gap-1.5">
                {/* Phones have room for the wordmark or for both links, not
                    all three, and neither does the md bar once the nav pill
                    joins them. Sign Up's page links on to sign in. */}
                <Link
                  to="/signin"
                  className={cn(
                    "hidden px-3 py-2 text-sm whitespace-nowrap text-content-muted",
                    "transition hover:text-content sm:max-md:block lg:block",
                    radius.pill,
                    focusRing
                  )}
                >
                  Sign In
                </Link>

                <Link
                  to="/signup"
                  className={cn(
                    "bg-accent px-3 py-2 text-sm font-semibold whitespace-nowrap text-white",
                    "transition-colors hover:bg-accent-hover sm:px-3.5",
                    radius.pill,
                    focusRing
                  )}
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>
        </nav>

        {/* Mobile nav — the account menu stays in the bar, so this is only the
            destinations the desktop pill holds. */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.ul
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
              className={cn(
                surface.floatingPanel,
                "mt-2 space-y-1 rounded-3xl p-2 md:hidden"
              )}
            >
              {navItems.map((item) => (
                <NavItemLink
                  key={item.label}
                  item={item}
                  variant="mobile"
                  onNavigate={() => setMobileOpen(false)}
                />
              ))}
            </motion.ul>
          )}
        </AnimatePresence>
      </div>

      {mobileSearchOpen && (
        <MobileSearchSheet onClose={() => setMobileSearchOpen(false)} />
      )}
    </div>
  );
};

const isTypingTarget = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

// #endregion Render

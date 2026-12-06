/**
 * src/hooks/useCaptcha.tsx
 *
 * Cloudflare Turnstile tokens for the Supabase Auth requests that are gated
 * by CAPTCHA once it's on in the dashboard: sign-up, sign-in (including the
 * password re-check in Settings), password reset, and resending a
 * confirmation email.
 *
 * Render `widget` inside the form and wrap each auth call in `withToken`. The
 * widget solves itself in the background on mount and only takes up space if
 * Cloudflare decides to show an interactive challenge. A token is single-use,
 * so `withToken` resets the widget after every call, success or failure, and
 * the next attempt gets a fresh one.
 *
 * Without `VITE_TURNSTILE_SITE_KEY` the widget renders nothing and every
 * token is `undefined`, which is what Supabase expects with CAPTCHA off (the
 * local stack, unit tests, E2E). Order matters in production: deploy with
 * the site key set *before* enabling CAPTCHA in Supabase, or every sign-in
 * is rejected for missing a token.
 */
import { useCallback, useRef } from "react";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";

const SITE_KEY =
  (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined) || undefined;

export function useCaptcha() {
  const ref = useRef<TurnstileInstance | null>(null);

  const withToken = useCallback(
    async <T,>(action: (captchaToken?: string) => Promise<T>): Promise<T> => {
      const widget = ref.current;
      if (!SITE_KEY || !widget) return action(undefined);

      // A failed or timed-out challenge still goes through, tokenless:
      // Supabase then rejects it with its own error, which the form already
      // knows how to show.
      const token = await widget.getResponsePromise().catch(() => undefined);
      try {
        return await action(token);
      } finally {
        widget.reset();
      }
    },
    []
  );

  const widget = SITE_KEY ? (
    <Turnstile
      ref={ref}
      siteKey={SITE_KEY}
      options={{
        appearance: "interaction-only",
        size: "flexible",
        theme: "dark",
      }}
    />
  ) : null;

  return { widget, withToken };
}

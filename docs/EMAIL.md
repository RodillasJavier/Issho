# Auth emails

Supabase Auth sends four emails for Issho: signup confirmation, password reset,
email change, and magic link. Stock Supabase sends them from a shared
`noreply@mail.app.supabase.io` address with one line of copy, which reads like
spam (issue #53) and is rate-limited to a handful per hour. Issho replaces both
the sender and the content.

| Email          | Template file                           | Subject                            |
| -------------- | --------------------------------------- | ---------------------------------- |
| Confirm signup | `supabase/templates/confirmation.html` | Confirm your email for Issho       |
| Reset password | `supabase/templates/recovery.html`     | Reset your Issho password          |
| Change email   | `supabase/templates/email_change.html` | Confirm your new email for Issho   |
| Magic link     | `supabase/templates/magic_link.html`   | Your Issho sign-in link            |

## Where the templates apply

- **Local stack:** `supabase/config.toml` (`[auth.email.template.*]`) points at
  the files, and mail lands in Mailpit at http://127.0.0.1:54424. Templates are
  read at startup, so run `supabase stop && supabase start` after editing one.
- **Hosted project:** `config.toml` does not reach it. Each subject and body has
  to be pasted into the dashboard (step 4 below). **The repo files are the
  source of truth.** Repaste after every edit, or production keeps the old copy.

The four files share one layout, copied into each because GoTrue templates have
no includes. Change the layout in all four. Keep the HTML table-based with
inline styles: email clients ignore `<style>` blocks and most modern CSS.
Template variables: `{{ .ConfirmationURL }}`, `{{ .Email }}`, and in
`email_change.html` `{{ .NewEmail }}`. The copy says the link "expires soon"
rather than a number, so it can't contradict the dashboard's OTP expiry.

## Production setup (one-time)

1. **Verified sending domain (done).** Mail goes out through Resend from the
   subdomain `contact.issho.live`, whose DNS lives at Squarespace: a DKIM `TXT`
   at `resend._domainkey.contact`, and an SPF `TXT` plus `MX` at
   `send.contact`. DMARC is the parent domain's record
   (`_dmarc.issho.live  TXT  "v=DMARC1; p=none;"`), which covers subdomains.
   The sender has to be an address on `contact.issho.live`: Resend rejects mail
   from any domain it hasn't verified, including the bare `issho.live`.

2. **Point Supabase at it.** In the Supabase dashboard, go to Authentication →
   Emails → SMTP Settings and enable custom SMTP:
   - Sender email: `no-reply@contact.issho.live`
   - Sender name: `Issho`
   - Host `smtp.resend.com`, port `465`, username `resend`, password = the API
     key

   (Resend's Supabase integration can fill these in for you.) Then raise
   Authentication → Rate Limits → "emails sent per hour" above the default if
   signups need it.

3. **Check the URLs.** Under Authentication → URL Configuration, set the Site URL
   to `https://www.issho.live` (the apex `issho.live` 308-redirects there) and
   make sure Redirect URLs include both `https://www.issho.live/**` and
   `https://issho.live/**`. The app sends people back to
   `window.location.origin` after confirming and to `/reset-password` after a
   reset, and Supabase drops any redirect not on that list.

   The templates load a 72px logo, `public/email-logo.png`, from
   `https://www.issho.live/email-logo.png` directly, because some mail clients
   won't follow a redirect for an image.

4. **Paste the templates, after deploying.** The templates load
   `email-logo.png` from the live site, so pasting one before the app deploy
   that ships it shows a broken logo. Then, under Authentication → Emails →
   Templates, for each row of the table above, set the subject and replace the
   body with the file's full contents.

5. **Test delivery.** Sign up at https://issho.live with a Gmail address and an
   Outlook address. In Gmail, open ⋮ → "Show original" and confirm SPF, DKIM,
   and DMARC all show `PASS`. https://www.mail-tester.com gives a spam score
   for one-off checks.

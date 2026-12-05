# Title

One to two sentence description.

- Main update 1
- Main update 2
- Main update 3

## Type of Change

- [ ] New feature
- [ ] Bug fix
- [ ] Breaking change
- [ ] Documentation update

## Referenced Issue(s)

- [Issue Number](Link)
- [Issue Number](Link)

## Testing Checklist

Tick what applies; strike through (`~~item~~`) anything that doesn't, rather than deleting it. See `docs/TESTING.md`.

**Automated**

- [ ] CI is green (lint, typecheck, unit, build, RLS, E2E)
- [ ] New or changed logic has tests at the right layer (unit / RLS / E2E)
- [ ] Security-critical changes (RLS, grants, friendship writes) were mutation-tested: broke it on purpose, saw the suite go red

**Manual**

- [ ] Ran the app locally and exercised the change end to end (happy path)
- [ ] Tried the edge cases: empty states, errors, loading
- [ ] Checked both signed-in and signed-out, with no flash of the wrong state on load
- [ ] Back/forward and reload keep the page, filters and search (URL state)
- [ ] Looks right on mobile and desktop widths

**Data & privacy**

- [ ] No new read path shows content beyond your own and your friends' (enforced in RLS, not the UI)
- [ ] Migrations are mirrored in `supabase/migrations/`, replay cleanly with `npm run db:reset`, and `database.types.ts` is updated

**Docs**

- [ ] `CLAUDE.md` / `docs/` updated if behavior or architecture changed

## Screenshots/Screen Recordings

Attach screenshots or screen recordings if you made a UI change.

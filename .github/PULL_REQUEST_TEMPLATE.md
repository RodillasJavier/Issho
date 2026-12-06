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

## Author Checklist

Tick what applies; strike through (`~~item~~`) anything that doesn't, rather than deleting it. See `docs/TESTING.md`.

**Automated**

- [ ] CI is green (lint, typecheck, unit, build, RLS, E2E)
- [ ] New or changed logic has tests at the right layer (unit / RLS / E2E)
- [ ] Security-critical changes (RLS, grants, friendship writes) were mutation-tested: broke it on purpose, saw the suite go red

**Data & privacy**

- [ ] No new read path shows content beyond your own and your friends' (enforced in RLS, not the UI)
- [ ] Migrations are mirrored in `supabase/migrations/`, replay cleanly with `npm run db:reset`, and `database.types.ts` is updated

**Docs**

- [ ] `CLAUDE.md` / `docs/` updated if behavior or architecture changed

## How to Test

<!--
Numbered checkbox steps a reviewer follows to check this PR by hand, ticking
each one off as they go. Write instructions, not a report of what you did.

- Setup first: anything beyond `npm run dev` on this branch (env vars, the
  local stack, an account or data in a particular state).
- One action per step, ending with what the reviewer should see.
- Cover what this change could break, not only the happy path. Depending on
  the change: errors and empty states, signed in vs signed out, Back and
  reload, mobile width.
- If a step can't be checked locally, say so and why.
- Nothing user-visible? Replace the steps with one line saying so and why.
-->

**Setup:**

1. [ ] Step, then what you should see

## Screenshots/Screen Recordings

Attach screenshots or screen recordings if you made a UI change.

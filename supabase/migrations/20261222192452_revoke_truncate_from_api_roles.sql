-- `grant all` (the baseline's table grants, and Supabase's default privileges
-- on `public`) hands anon and authenticated TRUNCATE, REFERENCES, TRIGGER and
-- (Postgres 17) MAINTAIN along with the four DML privileges they need. Row
-- level security does not apply to TRUNCATE at all, so as far as Postgres was
-- concerned an anonymous visitor was allowed to empty every table.
--
-- Nothing reaches it today: PostgREST has no verb for TRUNCATE and no function
-- here executes dynamic SQL. This removes the privilege so that stays true
-- when one is added, instead of depending on nobody ever adding one.
revoke truncate, references, trigger, maintain
  on all tables in schema public
  from anon, authenticated;

-- Tables created from here on. Supabase's defaults for `public` would grant
-- ALL again; this takes the same four back out for objects the migration role
-- creates. A later migration that writes `grant all on table ...` by hand
-- still re-adds them, and tests/rls/writeOwnership.test.ts fails when one
-- does.
alter default privileges in schema public
  revoke truncate, references, trigger, maintain on tables
  from anon, authenticated;

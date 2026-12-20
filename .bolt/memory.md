# Project memory

## Product intent & audience

- Back-office app managing parking lots ("lots"), with per-user lot records (`public.user_lots`).
- Self-service signup: anonymous visitors create a lot registration supplying their own credentials.
- Admins can also perform registrations themselves (explicitly supported use case).
- Two user roles per lot: `gestionnaire` (manager) and `employe` (employee), each with username/password columns.
- Database is Supabase/Postgres (PostgREST, RLS policies, `NOTIFY pgrst 'reload schema'` migration pattern).
- Other data domains present: licenses, business data files (sales, products, purchases, settings), platform settings, and a `public.users` accounts table.

## Brand personality & voice

- French-language UI and communications; concise, operational tone.

## Visual design & UX direction

- UI stack per global instructions (React + Tailwind, lucide-react, no extra UI/icon packages).

## Decisions, constraints & rationale

- `user_lots` RLS: public insert policy `"allow_public_user_lot_signup"` (`anon`) requires non-empty `id`, `gestionnaire_username`, `gestionnaire_password`, `employe_username`, `employe_password`, and `id` prefixed `"UL-%"` — covers self-service and admin signups.
- Select/update/delete policies untouched; admin registrations fall under a separate policy ("Owner can manage all user lots") not enforcing the `"UL-%"` format.
- Full database backup created in-DB ("vault") before planned policy overhaul: protected area in the same Supabase DB, app-inaccessible, admin/DBA-only restore; verified row-by-row (~36 records across lots, users, licenses, business files, platform settings).
- Known limitation: vault shares the DB (guards logic/policy errors, not full loss); Supabase platform backups cover disaster recovery.
- Additive migration applied (nothing closed, existing rules untouched) preparing progressive migration to Supabase Auth:
  - `public.users` gained `auth_user_id` (FK → `auth.users`, ON DELETE SET NULL), `auth_email`, `auth_email_is_synthetic` (default false), `auth_migrated_at`; partial unique indexes on non-null `auth_user_id` and `lower(auth_email)`.
  - New `public.auth_migration_rate_limits` table (HMAC fingerprint PK, sliding window, attempt counter) — RLS on, all privileges revoked from PUBLIC/anon/authenticated, service_role only.
  - New `SECURITY DEFINER` function `consume_auth_migration_rate_limit(fingerprint, max_attempts≤30 default 8, window 30–3600s default 900s)`; validates inputs, sliding-window upsert, execute granted to service_role only. Fingerprints are HMAC — never raw username/IP.
- Credentials are sensitive: never echo or store actual values in memory or logs; honor secure credential storage.

## Open questions & assumptions

- Should admin (authenticated-session) lot registrations also follow `"UL-%"` + non-empty rules? Offered; awaiting decision.
- Planned RLS policy overhaul still pending — vault remains the restore point of record until validated.
- Supabase Auth migration is staged: subsequent migrations must close anon paths, migrate/link existing users (with synthetic emails flagged via `auth_email_is_synthetic`), and consume rate limits server-side only (service_role). Rate limiter uses provided defaults (8 attempts / 900s).
- Assumption: passwords in `user_lots` are hashed/secured elsewhere; policies only validate non-emptiness/format.
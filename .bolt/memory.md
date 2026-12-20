# Project memory

## Product intent & audience

- Back-office app managing parking lots ("lots"), with per-user lot records (`public.user_lots`).
- Self-service signup: anonymous visitors create a lot registration supplying their own credentials.
- Admins can also perform registrations themselves (explicitly supported use case).
- Two user roles per lot: `gestionnaire` (manager) and `employe` (employee), each with username/password columns.
- Supabase/Postgres backend (PostgREST, RLS, `NOTIFY pgrst 'reload schema'` migration pattern).
- Domains: clients, suppliers, licenses/license_payments, business data (`user_data`, `users`), platform settings, projects.

## Brand personality & voice

- French-language UI and communications; concise, operational tone.

## Visual design & UX direction

- UI stack per global instructions (React + Tailwind, lucide-react, no extra UI/icon packages).

## Decisions, constraints & rationale

- `user_lots` public insert policy `"allow_public_user_lot_signup"` (`anon`): non-empty `id`, `gestionnaire_username/password`, `employe_username/password`, `id` prefixed `"UL-%"` — covers self-service and admin signups. Select/update/delete include an "Owner can manage all user lots" policy not enforcing the `"UL-%"` format.
- Full DB backup created in-DB ("vault") before the planned policy overhaul: protected area in same Supabase DB, app-inaccessible, admin/DBA-only restore; verified (~36 records). Limitation: same DB, so guards logic errors, not disaster; Supabase platform backups cover DR.
- Additive migration applied preparing Supabase Auth migration:
  - `public.users` gained `auth_user_id` (FK → `auth.users`, ON DELETE SET NULL), `auth_email`, `auth_email_is_synthetic`, `auth_migrated_at`; partial unique indexes on non-null `auth_user_id` and `lower(auth_email)`.
  - `public.auth_migration_rate_limits` (HMAC fingerprint PK, sliding window, attempt counter), RLS on, service_role only; `SECURITY DEFINER` `consume_auth_migration_rate_limit(...)` (defaults 8 attempts / 900s), execute granted to service_role only; fingerprints are HMAC, never raw username/IP.
- Credentials are sensitive: never echo or store actual values in memory or logs; honor secure credential storage.

## Open questions & assumptions

- Should admin (authenticated-session) lot registrations also follow `"UL-%"` + non-empty rules? Offered; awaiting decision.
- RLS overhaul still pending; vault remains the restore point until validated. Audit identified three primary targets: broken "Owner can delete" rules, `CURRENT_USER` misuse, and fully public write tables.
- Supabase Auth migration staged: close anon paths, migrate/link existing users (synthetic emails flagged), consume rate limits server-side only (service_role, defaults 8/900s).
- Assumption: passwords in `user_lots`/`users` are hashed/secured elsewhere; policies only validate non-emptiness/format.
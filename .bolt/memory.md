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
- Full security audit run (policies + RLS flags + grants for anon/authenticated/PUBLIC/service_role). Key findings:
  1. **Critical**: `anon` holds TRUNCATE (plus REFERENCES, TRIGGER) on 7 tables (clients, suppliers, license_payments, platform settings, user_data, user_lots, users) — not gated by RLS; must be revoked everywhere.
  2. Grants broader than policies (e.g. anon DELETE on licenses/users/user_lots); "Owner can delete" policies effectively pass if any owner row exists (no `auth.uid()` binding).
  3. `stock_sales_calculations`: RLS on but no policies/grants — inaccessible from app (currently empty); decide to enable or leave locked.
  4. `projects`: policies reference authenticated users but no grants to `authenticated` — policies ineffective; table empty and unused by app.
  5. Unconditional public write remains on clients, suppliers, platform settings, user_data — main target of the pending RLS overhaul.
- Agreed next step offered: migration prioritizing TRUNCATE/REFERENCES/TRIGGER revocation from anon/authenticated.

## Open questions & assumptions

- Should admin (authenticated-session) lot registrations also follow `"UL-%"` + non-empty rules? Offered; awaiting decision.
- RLS overhaul still pending; vault remains the restore point until validated. Audit confirmed priorities: broken "Owner can delete" rules, `CURRENT_USER` misuse, fully public write tables — now plus grant revocations (TRUNCATE et al.).
- Supabase Auth migration staged: close anon paths, migrate/link existing users (synthetic emails flagged), consume rate limits server-side only (service_role, defaults 8/900s).
- Decide fate of `stock_sales_calculations` (enable access vs stay locked) and `projects` (grant to authenticated vs drop/ignore).
- Assumption: passwords in `user_lots`/`users` are hashed/secured elsewhere; policies only validate non-emptiness/format.
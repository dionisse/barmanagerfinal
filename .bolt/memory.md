# Project memory

## Product intent & audience

- Back-office app managing parking lots ("lots"), with per-user lot records (`public.user_lots`).
- Self-service signup: anonymous visitors create a lot registration supplying their own credentials.
- Admins can also perform registrations themselves (explicitly supported use case).
- Two user roles per lot: `gestionnaire` (manager) and `employe` (employee), each with username/password columns.
- Database is Supabase/Postgres (PostgREST, RLS policies, `NOTIFY pgrst 'reload schema'` migration pattern).
- Other data domains present: licenses, business data files (sales, products, purchases, settings), platform settings.

## Brand personality & voice

- French-language UI and communications; concise, operational tone.

## Visual design & UX direction

- Tech stack per global instructions: React + Tailwind, lucide-react icons, no separate UI/icon packages (not restated further).

## Decisions, constraints & rationale

- `user_lots` RLS: public insert policy `"allow_public_user_lot_signup"` (`anon`) requires non-empty (after trim) `id`, `gestionnaire_username`, `gestionnaire_password`, `employe_username`, `employe_password`, and `id` prefixed `"UL-%"` — covers both self-service and admin signups.
- Select/update/delete policies untouched; admin registrations fall under a separate existing policy ("Owner can manage all user lots") that does not enforce the `"UL-%"` format.
- Full database backup created in-DB ("vault") before a planned policy overhaul: a separate protected area inside the same Supabase database, inaccessible from the app; only admin/DBA can read or restore. Snapshot verified row-by-row (~36 records across lots, user accounts, licenses, business data files, platform settings; empty tables covered too).
- Restoration procedure: rows can be re-injected from the vault on request; vault reflects state at backup time.
- Known limitation: vault lives in the same database (protects against logic/policy errors, not full DB loss); Supabase platform automatic backups cover disaster recovery.
- Credentials are sensitive: never echo or store actual values in memory or logs; honor references to secure credential storage wherever consumed.

## Open questions & assumptions

- Should admin (authenticated-session) registrations also follow the `"UL-%"` + non-empty rules? Offered; awaiting decision.
- Planned imminent RLS policy overhaul — vault should be treated as restore point of record until the change is validated; user may request a fresh backup after the migration.
- Assumption: passwords in `user_lots` are hashed/secured elsewhere; policies only validate non-emptiness/format.
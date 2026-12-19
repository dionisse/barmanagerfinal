# Project memory

## Product intent & audience

- Back-office app managing parking lots ("lots"), with per-user lot records (`public.user_lots`).
- Self-service signup: anonymous visitors create a lot registration supplying their own credentials.
- Admins can also perform registrations themselves (explicitly supported use case).
- Two user roles per lot: `gestionnaire` (manager) and `employe` (employee), each with username/password columns.
- Database is Supabase/Postgres (PostgREST, RLS policies, `NOTIFY pgrst 'reload schema'` migration pattern).

## Brand personality & voice

- French-language UI and communications; concise, operational tone.

## Visual design & UX direction

- (Established via global prompt instructions: React + Tailwind, lucide-react icons; no separate UI/icon packages.)

## Decisions, constraints & rationale

- `user_lots` has RLS enabled. Public insert policy `"allow_public_user_lot_signup"` (`anon`) requires non-empty (after trim): `id`, `gestionnaire_username`, `gestionnaire_password`, `employe_username`, `employe_password`, AND `id` prefixed `"UL-%"` — format constraint restored at user request to also cover admin-made signups.
- Select/update/delete policies untouched.
- Note: connected admin registrations fall under a separate existing policy ("Owner can manage all user lots") which does NOT enforce the `"UL-%"` format; user has not yet asked to align them.
- Credentials are sensitive: never echo or store actual values in memory or logs; honor references to secure credential storage wherever consumed.

## Open questions & assumptions

- Should admin (authenticated-session) registrations also be required to follow the `"UL-%"` + non-empty rules? Offered to user; awaiting decision.
- Assumption: passwords in `user_lots` are hashed/secured elsewhere; insert policies only validate non-emptiness/format.
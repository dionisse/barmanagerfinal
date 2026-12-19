# Project memory

## Product intent & audience

- Back-office app managing parking lots ("lots"), with per-user lot records (`public.user_lots`).
- Self-service signup flow: anonymous visitors can create a lot registration supplying their own credentials.
- Two user roles per lot: `gestionnaire` (manager) and `employe` (employee), each with username/password columns.
- Database is Supabase/Postgres (PostgREST, RLS policies, `NOTIFY pgrst 'reload schema'` migration pattern).

## Brand personality & voice

- French-language UI and communications; concise, operational tone.

## Visual design & UX direction

- (Established via global prompt instructions: React + Tailwind, lucide-react icons; no separate UI/icon packages.)

## Decisions, constraints & rationale

- `user_lots` has RLS enabled; the only active insert policy is `"allow_public_user_lot_signup"` for `anon`, requiring non-empty (after trim): `id`, `gestionnaire_username`, `gestionnaire_password`, `employe_username`, `employe_password`.
- Previous policy (id prefixed `"UL-%"`, only usernames validated) was deliberately dropped; the "UL-%" id-prefix constraint no longer exists — flagged to user, pending their confirmation whether to restore it.
- Select/update/delete policies on `user_lots` were left untouched.
- Password columns exist in plaintext-checked policies; treat credentials as sensitive — never echo or store actual values in memory or logs. References to secure credential storage should be honored wherever these credentials are consumed.

## Open questions & assumptions

- Should the `"UL-%"` id format constraint be re-added on top of the new non-empty validation? (Awaiting user decision.)
- Assumption: passwords stored in `user_lots` are handled via secure storage/hashing elsewhere; insertion policy only checks non-emptiness.
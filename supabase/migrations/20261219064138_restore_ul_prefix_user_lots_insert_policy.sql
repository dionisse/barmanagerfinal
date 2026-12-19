/*
# Restore UL-% id prefix on user_lots insert policy

1. Purpose
- Re-add the requirement that a new lot registration's `id` starts with "UL-" (prefix "UL-%"), which was dropped in the previous migration.
- Keeps the non-empty validation added previously: `id`, `gestionnaire_username`, `gestionnaire_password`, `employe_username`, `employe_password` must all be non-blank after trimming.
- This covers both self-service signups by anonymous visitors and registrations created by an admin: any insert must follow the same id format and field validation.

2. Security changes
- Drop and recreate the INSERT policy "allow_public_user_lot_signup" on `user_lots` for `anon`, now combining the "UL-%" prefix check with the non-empty field checks.

3. Notes
- SELECT / UPDATE / DELETE policies on `user_lots` are unchanged.
- Idempotent: policy dropped before creation.
*/

ALTER TABLE public.user_lots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "allow_public_user_lot_signup" ON public.user_lots;

CREATE POLICY "allow_public_user_lot_signup"
  ON public.user_lots
  FOR INSERT
  TO anon
  WITH CHECK (
    id LIKE 'UL-%'
    AND NULLIF(BTRIM(id), '') IS NOT NULL
    AND NULLIF(BTRIM(gestionnaire_username), '') IS NOT NULL
    AND NULLIF(BTRIM(gestionnaire_password), '') IS NOT NULL
    AND NULLIF(BTRIM(employe_username), '') IS NOT NULL
    AND NULLIF(BTRIM(employe_password), '') IS NOT NULL
  );

NOTIFY pgrst, 'reload schema';
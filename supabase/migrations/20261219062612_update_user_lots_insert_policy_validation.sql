/*
# Update user_lots insert policy validation

1. Purpose
- Replace the old INSERT policy on `user_lots` (which required an id starting with "UL-%" and only checked the two usernames) with a new policy that validates that all five key fields are non-empty: `id`, `gestionnaire_username`, `gestionnaire_password`, `employe_username`, `employe_password`.

2. Security changes
- Enable RLS on `user_lots` (already enabled, kept as-is).
- Drop the old insert policies ("allow_all_user_lots", "Allow anonymous insert to user_lots", "Allow anon to insert user lots", "Allow insert user lots") if they exist.
- Create policy "allow_public_user_lot_signup" for INSERT to `anon`, requiring every validated field to be non-blank after trimming.

3. Notes
- Existing SELECT / UPDATE / DELETE policies on `user_lots` are unchanged.
- The migration is idempotent: policies are dropped before creation.
*/

ALTER TABLE public.user_lots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "allow_all_user_lots" ON public.user_lots;
DROP POLICY IF EXISTS "Allow anonymous insert to user_lots" ON public.user_lots;
DROP POLICY IF EXISTS "Allow anon to insert user lots" ON public.user_lots;
DROP POLICY IF EXISTS "Allow insert user lots" ON public.user_lots;
DROP POLICY IF EXISTS "allow_public_user_lot_signup" ON public.user_lots;

CREATE POLICY "allow_public_user_lot_signup"
  ON public.user_lots
  FOR INSERT
  TO anon
  WITH CHECK (
    NULLIF(BTRIM(id), '') IS NOT NULL
    AND NULLIF(BTRIM(gestionnaire_username), '') IS NOT NULL
    AND NULLIF(BTRIM(gestionnaire_password), '') IS NOT NULL
    AND NULLIF(BTRIM(employe_username), '') IS NOT NULL
    AND NULLIF(BTRIM(employe_password), '') IS NOT NULL
  );

NOTIFY pgrst, 'reload schema';
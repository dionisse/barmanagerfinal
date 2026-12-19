-- Restore public sign-up while keeping existing user_lots inaccessible for arbitrary writes.
-- The client uses custom username/password auth, so registrations use the Supabase anon role.
-- Older policies (including allow_all_user_lots from FIX_MISSING_COLUMNS.sql) were
-- permissive and OR together in PostgreSQL; remove those INSERT/ALL policies first.

ALTER TABLE public.user_lots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "allow_all_user_lots" ON public.user_lots;
DROP POLICY IF EXISTS "Allow anonymous insert to user_lots" ON public.user_lots;
DROP POLICY IF EXISTS "Allow anon to insert user lots" ON public.user_lots;
DROP POLICY IF EXISTS "Allow insert user lots" ON public.user_lots;
DROP POLICY IF EXISTS "allow_public_user_lot_signup" ON public.user_lots;

-- A public visitor may create a new lot only with the fields used by registration.
-- Do not constrain the id to the legacy UL-* prefix: current clients generate UUIDs.
-- No public UPDATE or DELETE policy is created here.
CREATE POLICY "allow_public_user_lot_signup"
  ON public.user_lots
  FOR INSERT
  TO anon
  WITH CHECK (
    NULLIF(BTRIM(id::text), '') IS NOT NULL
    AND NULLIF(BTRIM(gestionnaire_username), '') IS NOT NULL
    AND NULLIF(BTRIM(gestionnaire_password), '') IS NOT NULL
    AND NULLIF(BTRIM(employe_username), '') IS NOT NULL
    AND NULLIF(BTRIM(employe_password), '') IS NOT NULL
  );

-- Ask PostgREST to reload its schema and policy metadata.
NOTIFY pgrst, 'reload schema';

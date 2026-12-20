/*
# Prepare additive migration toward Supabase Auth

1. Purpose
- Additive preparation for a progressive migration of the app's custom username/password accounts to Supabase Auth. This migration does NOT close existing anon policies and is not, by itself, a complete security fix. Applied only after the confirmed full backup.

2. Modified tables
- `public.users`: adds optional columns `auth_user_id` (uuid, link to auth.users), `auth_email` (text), `auth_email_is_synthetic` (boolean, default false), `auth_migrated_at` (timestamptz). All nullable except the boolean flag; no data is changed.

3. New tables
- `public.auth_migration_rate_limits`: HMAC fingerprint rate-limit store for the migration flow. Primary key on fingerprint, attempt counter (>= 0), rolling window start and update timestamps.

4. Indexes
- Partial unique index `users_auth_user_id_unique` on non-null `auth_user_id`.
- Partial unique index `users_auth_email_unique` on lowercased non-null `auth_email`.

5. New functions
- `public.consume_auth_migration_rate_limit(p_fingerprint, p_max_attempts, p_window_seconds)`: SECURITY DEFINER, atomically consumes one attempt for a fingerprint inside a rolling window and returns whether the attempt is allowed. Input-validated.

6. Security changes
- RLS enabled on `auth_migration_rate_limits`; all privileges revoked from PUBLIC/anon/authenticated on the table; full access granted to `service_role` only.
- EXECUTE on the rate-limit function revoked from PUBLIC/anon/authenticated and granted to `service_role` only.
- `search_path` pinned on the function (public, pg_temp).

7. Notes
- Idempotent: IF NOT EXISTS on columns/table/indexes, CREATE OR REPLACE for the function, revokes are unconditional.
- No existing policy is modified or dropped in this migration.
*/

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS auth_user_id uuid
    REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS auth_email text,
  ADD COLUMN IF NOT EXISTS auth_email_is_synthetic boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS auth_migrated_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS users_auth_user_id_unique
  ON public.users(auth_user_id)
  WHERE auth_user_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS users_auth_email_unique
  ON public.users(lower(auth_email))
  WHERE auth_email IS NOT NULL;

-- Fingerprints HMAC (jamais un nom d'utilisateur ou une adresse IP en clair).
-- Seul le serveur service_role pourra consommer ce limiteur pendant la migration.
CREATE TABLE IF NOT EXISTS public.auth_migration_rate_limits (
  fingerprint text PRIMARY KEY,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.auth_migration_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.auth_migration_rate_limits FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.auth_migration_rate_limits TO service_role;

CREATE OR REPLACE FUNCTION public.consume_auth_migration_rate_limit(
  p_fingerprint text,
  p_max_attempts integer DEFAULT 8,
  p_window_seconds integer DEFAULT 900
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  allowed boolean;
BEGIN
  IF p_fingerprint IS NULL OR length(p_fingerprint) < 32 OR length(p_fingerprint) > 128
     OR p_max_attempts < 1 OR p_max_attempts > 30
     OR p_window_seconds < 30 OR p_window_seconds > 3600 THEN
    RETURN false;
  END IF;

  INSERT INTO public.auth_migration_rate_limits AS stored
    (fingerprint, window_started_at, attempt_count, updated_at)
  VALUES (p_fingerprint, now(), 1, now())
  ON CONFLICT (fingerprint) DO UPDATE
  SET window_started_at = CASE
        WHEN stored.window_started_at + make_interval(secs => p_window_seconds) <= now() THEN now()
        ELSE stored.window_started_at
      END,
      attempt_count = CASE
        WHEN stored.window_started_at + make_interval(secs => p_window_seconds) <= now() THEN 1
        ELSE stored.attempt_count + 1
      END,
      updated_at = now()
  RETURNING attempt_count <= p_max_attempts INTO allowed;

  RETURN COALESCE(allowed, false);
END;
$$;

REVOKE ALL ON FUNCTION public.consume_auth_migration_rate_limit(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_auth_migration_rate_limit(text, integer, integer) TO service_role;

NOTIFY pgrst, 'reload schema';
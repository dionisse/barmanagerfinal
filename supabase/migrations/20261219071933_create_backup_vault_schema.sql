/*
# Create protected backup vault for full database snapshots

1. Purpose
- Create a dedicated `backups` schema that lives OUTSIDE the public schema, so it is never exposed through the Data API and never affected by RLS policy changes on public tables.
- Add a `backups.snapshots` table storing full JSON snapshots of every public table, with a label and timestamp.

2. New objects
- Schema `backups`
- Table `backups.snapshots`: `id` (uuid), `label` (text), `payload` (jsonb), `created_at` (timestamptz)

3. Security
- The schema is not exposed via the Data API (only `public` is), and no grants are given to anon/authenticated, so application users cannot read or modify the backups.
- Restores are performed by an administrator through the SQL console only.
*/

CREATE SCHEMA IF NOT EXISTS backups;

CREATE TABLE IF NOT EXISTS backups.snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
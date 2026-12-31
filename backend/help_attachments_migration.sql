-- RoadNexus Help attachment management migration.
-- Run against an isolated Neon development branch first. Do not run against production
-- without reviewing the schema, permissions, backup and rollback plan.

BEGIN;

-- reporting.sql may already have added this UUID column. Ensure it is populated and
-- generated for every new attachment regardless of which migration ran first.
ALTER TABLE roadnexus_app.attachments
  ADD COLUMN IF NOT EXISTS attachment_id uuid DEFAULT gen_random_uuid();
ALTER TABLE roadnexus_app.attachments
  ALTER COLUMN attachment_id SET DEFAULT gen_random_uuid();
UPDATE roadnexus_app.attachments
SET attachment_id = gen_random_uuid()
WHERE attachment_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS attachments_attachment_id_key
  ON roadnexus_app.attachments(attachment_id);
ALTER TABLE roadnexus_app.attachments
  ALTER COLUMN attachment_id SET NOT NULL;

-- Metadata is kept in a Help-specific table so the existing Report attachment contract
-- and its incident_media references remain unchanged.
CREATE TABLE IF NOT EXISTS roadnexus_app.help_attachment_metadata (
  attachment_id uuid PRIMARY KEY
    REFERENCES roadnexus_app.attachments(attachment_id) ON DELETE CASCADE,
  filename text NOT NULL,
  content_type text NOT NULL,
  media_type text NOT NULL CHECK (media_type IN ('image', 'video')),
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE
  ON TABLE roadnexus_app.help_attachment_metadata TO roadnexus_api;
GRANT SELECT, INSERT, DELETE
  ON TABLE roadnexus_app.attachments TO roadnexus_api;

COMMIT;

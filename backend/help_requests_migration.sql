-- Run once in the Neon SQL Editor using a database owner/admin connection.
-- This is additive: it retains all existing RoadNexus activity and attachment rows.

ALTER TABLE roadnexus_app.activity
  ADD COLUMN IF NOT EXISTS help_reference text;

ALTER TABLE roadnexus_app.activity
  ADD COLUMN IF NOT EXISTS help_share_options jsonb;

UPDATE roadnexus_app.activity
SET help_share_options = '{"includePreciseLocation":true,"includeLandmark":true,"includeDescription":true,"includeVehicleDetails":true,"includeRegistration":true}'::jsonb
WHERE kind = 'Help' AND help_share_options IS NULL;

-- Backfill old Help records from the account phone suffix + UTC time (HHMMSS).
WITH source AS (
  SELECT a.id, a.owner,
         LPAD(COALESCE(NULLIF(RIGHT(REGEXP_REPLACE(COALESCE((NULLIF(d.profile::text, '')::jsonb)->>'phone', ''), '\D', '', 'g'), 4), ''), '0000'), 4, '0')
           || TO_CHAR(a.created::timestamptz AT TIME ZONE 'UTC', 'HH24MISS') AS base_ref
  FROM roadnexus_app.activity a
  LEFT JOIN roadnexus_app.devices d ON d.id = a.owner
  WHERE a.kind = 'Help' AND a.help_reference IS NULL
), ranked AS (
  SELECT id, owner, base_ref,
         ROW_NUMBER() OVER (PARTITION BY owner, base_ref ORDER BY id) AS duplicate_number
  FROM source
)
UPDATE roadnexus_app.activity a
SET help_reference = CASE
  WHEN ranked.duplicate_number = 1 THEN ranked.base_ref
  ELSE ranked.base_ref || a.id::text
END
FROM ranked
WHERE a.id = ranked.id;

CREATE UNIQUE INDEX IF NOT EXISTS help_reference_per_owner
  ON roadnexus_app.activity(owner, help_reference)
  WHERE kind = 'Help' AND help_reference IS NOT NULL;

GRANT SELECT, INSERT
  ON TABLE roadnexus_app.activity TO roadnexus_api;
GRANT UPDATE(title, description, latitude, longitude, help_reference, help_share_options)
  ON TABLE roadnexus_app.activity TO roadnexus_api;

CREATE TABLE prototypes (
 prototype_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner text NOT NULL REFERENCES devices(id), token_hash text UNIQUE NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), revoked boolean DEFAULT false NOT NULL
);
ALTER TABLE incident_reports
 ADD COLUMN prototype_id uuid REFERENCES prototypes(prototype_id),
 ADD COLUMN nearby_landmark text,
 ADD COLUMN location_address text,
 ADD COLUMN ai_confidence real CHECK(ai_confidence BETWEEN 0 AND 1),
 ADD COLUMN capture_source text NOT NULL DEFAULT 'Phone' CHECK(capture_source IN ('Phone','Prototype')),
 ADD COLUMN captured_at timestamptz,
 ADD COLUMN activity_id bigint UNIQUE REFERENCES activity(id),
 ADD COLUMN ai_label text;
ALTER TABLE attachments ADD COLUMN attachment_id uuid UNIQUE DEFAULT gen_random_uuid();
ALTER TABLE incident_media ADD COLUMN attachment_id uuid REFERENCES attachments(attachment_id);
CREATE TABLE report_drafts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner text NOT NULL REFERENCES devices(id),
 prototype_id uuid REFERENCES prototypes(prototype_id), capture_id uuid NOT NULL,
 captured_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 incident_type text NOT NULL, description text NOT NULL, nearby_landmark text NOT NULL DEFAULT '',
 location_address text NOT NULL DEFAULT '', latitude double precision NOT NULL, longitude double precision NOT NULL,
 ai_label text, ai_confidence real CHECK(ai_confidence BETWEEN 0 AND 1), image bytea,
 report_id uuid REFERENCES incident_reports(report_id), UNIQUE(owner,capture_id)
);
CREATE INDEX pending_drafts ON report_drafts(owner,created_at DESC) WHERE report_id IS NULL;

"""Extend reporting for the dashboard without assigning historical ratings."""
from pg_config import ADMIN, connect

with connect(ADMIN) as db:
    db.execute("""
        SET LOCAL lock_timeout='5s';
        ALTER TABLE roadnexus_app.activity ADD COLUMN IF NOT EXISTS severity text
            CHECK (severity IN ('Low','Moderate','High','Critical'));
        ALTER TABLE public.report_drafts ADD COLUMN IF NOT EXISTS severity text
            CHECK (severity IN ('Low','Moderate','High','Critical'));
        ALTER TABLE public.incident_reports DROP CONSTRAINT incident_reports_incident_type_check,
            ADD CONSTRAINT incident_reports_incident_type_check CHECK (incident_type IN (
                'Pothole','Accident','Roadblock','Traffic Jam','Vehicle Breakdown','Other Hazard',
                'Debris','Fire / Smoke'));
    """)
    print("Dashboard migration complete. Activity rows retained:",
          db.execute("SELECT count(*) FROM roadnexus_app.activity").fetchone()[0])

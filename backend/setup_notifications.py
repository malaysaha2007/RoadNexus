"""One-time grants and deduplication key for the RoadNexus notification inbox."""
from pg_config import ADMIN, connect

with connect(ADMIN) as db:
    db.execute("""
        SET LOCAL lock_timeout='5s';
        ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS event_key text;
        CREATE UNIQUE INDEX IF NOT EXISTS inbox_event ON public.notifications(user_id,event_key);
        CREATE INDEX IF NOT EXISTS inbox_recent ON public.notifications(user_id,created_at DESC);
        CREATE INDEX IF NOT EXISTS recent_hazards ON public.incident_reports(reported_at DESC)
          WHERE status IN ('Pending','Verified');
        GRANT SELECT, INSERT, UPDATE(is_read) ON public.notifications TO roadnexus_api;
        GRANT SELECT(user_id,report_id,location,status,incident_type,reported_at,expires_at,resolved_at)
          ON public.incident_reports TO roadnexus_api;
    """)
    print("Current reports",db.execute("""SELECT incident_type,status,reported_at,
        expires_at, resolved_at IS NOT NULL FROM public.incident_reports ORDER BY reported_at DESC LIMIT 3""").fetchall())

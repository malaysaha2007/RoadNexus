from pg_config import ADMIN, ROOT, connect

with connect(ADMIN) as db:
    db.execute("SET LOCAL lock_timeout='5s'")
    db.execute("SET LOCAL search_path=public,roadnexus_app")
    db.execute((ROOT/"reporting.sql").read_text(encoding="utf-8-sig"))
    db.execute("""
        GRANT SELECT,INSERT,UPDATE,DELETE ON public.report_drafts TO roadnexus_api;
        GRANT SELECT,INSERT,UPDATE ON public.prototypes TO roadnexus_api;
        GRANT INSERT,SELECT(report_id) ON public.incident_reports TO roadnexus_api;
        GRANT INSERT ON public.incident_media TO roadnexus_api
    """)
print("Reporting migration committed")

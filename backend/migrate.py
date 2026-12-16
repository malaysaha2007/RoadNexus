import json
import secrets
import sqlite3
from contextlib import closing
from datetime import datetime
from psycopg import sql
from pg_config import ADMIN, APP, ROOT, connect, protect

SOURCE = ROOT.parent / "database/roadnexus.sqlite3"


def migrate(apply=False):
    password = secrets.token_urlsafe(36)
    if APP.exists():
        raise RuntimeError("App already configured")
    with closing(sqlite3.connect(SOURCE.as_uri()+"?mode=ro", uri=True)) as src:
        backup = SOURCE.with_suffix(".sqlite3.backup-"+datetime.now().strftime("%Y%m%d-%H%M%S-%f"))
        with closing(sqlite3.connect(backup)) as snapshot:
            src.backup(snapshot)
            if snapshot.execute("pragma integrity_check").fetchone() != ("ok",):
                raise RuntimeError("Backup verification failed")
            print("Verified backup", backup)
            with connect(ADMIN) as db:
                db.execute("SET LOCAL lock_timeout='5s'")
                db.execute("CREATE SCHEMA roadnexus_app")
                db.execute("SET LOCAL search_path=roadnexus_app,public")
                db.execute("ALTER TABLE public.users DROP CONSTRAINT users_phone_key, ALTER COLUMN phone DROP NOT NULL")
                if db.execute("SELECT count(*) FROM public.users").fetchone()[0]:
                    raise RuntimeError("Expected empty users table")
                db.execute((ROOT/"schema.sql").read_text())
                for table in ("devices","accounts","activity","attachments","deliveries","sessions"):
                    rows = snapshot.execute(f"SELECT * FROM {table}")
                    fields = ",".join(col[0] for col in rows.description)
                    placeholders = ",".join(["%s"]*len(rows.description))
                    with db.cursor() as cur:
                        cur.executemany(f"INSERT INTO {table} ({fields}) VALUES ({placeholders})",rows)
                    count = db.execute(f"SELECT count(*) FROM {table}").fetchone()[0]
                    if count != snapshot.execute(f"SELECT count(*) FROM {table}").fetchone()[0]:
                        raise RuntimeError(table)
                    print(table,count)
                db.execute("SELECT setval(pg_get_serial_sequence('activity','id'),coalesce(max(id),0)+1,false) FROM activity")
                for email,owner,profile in snapshot.execute("SELECT email,owner,profile FROM email_accounts JOIN devices ON id=owner"):
                    data=json.loads(profile or "{}")
                    if profile and data["email"] != email:
                        raise RuntimeError("Profile mismatch")
                    uid=db.execute("""INSERT INTO public.users(email,full_name,phone,profile_image,is_verified)
                        VALUES (%s,%s,%s,%s,true) RETURNING user_id""",
                        (email,data.get("name"),data.get("phone"),data.get("photo") or None)).fetchone()[0]
                    db.execute("INSERT INTO email_accounts VALUES (%s,%s,%s)",(email,owner,uid))
                print("users",db.execute("SELECT count(*) FROM public.users").fetchone()[0])
                db.execute(sql.SQL("CREATE ROLE roadnexus_api LOGIN PASSWORD {}").format(sql.Literal(password)))
                db.execute("""GRANT USAGE ON SCHEMA roadnexus_app,public TO roadnexus_api;
                    GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA roadnexus_app TO roadnexus_api;
                    GRANT USAGE ON ALL SEQUENCES IN SCHEMA roadnexus_app TO roadnexus_api;
                    GRANT SELECT,INSERT,UPDATE(full_name,phone,profile_image) ON public.users TO roadnexus_api;
                    GRANT INSERT(user_id) ON public.user_settings TO roadnexus_api""")
                if apply:
                    APP.write_bytes(protect(password))
                else:
                    db.rollback()
                    print("Dry run rolled back")


if __name__ == "__main__":
    import sys
    migrate(sys.argv[1:]==["--apply"])

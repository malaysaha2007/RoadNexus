"""Exercise the API against an isolated PostgreSQL schema using the installed server."""
import json

import hashlib
import os
from contextlib import contextmanager
import secrets
from pg_config import ADMIN, ROOT, connect


@contextmanager
def isolated_schema():
    schema = "smoke_" + secrets.token_hex(10)
    with connect(ADMIN, autocommit=True) as admin:
        admin.execute(f"CREATE SCHEMA {schema}")
        try:
            admin.execute(f"SET search_path={schema}")
            admin.execute("CREATE TABLE users (LIKE public.users INCLUDING DEFAULTS INCLUDING CONSTRAINTS, PRIMARY KEY(user_id))")
            admin.execute("CREATE UNIQUE INDEX email_ci ON users(lower(email))")
            admin.execute((ROOT/"schema.sql").read_text())
            admin.execute("CREATE TABLE incident_reports (LIKE public.incident_reports INCLUDING DEFAULTS INCLUDING CONSTRAINTS, PRIMARY KEY(report_id))")
            admin.execute("CREATE TABLE incident_media (LIKE public.incident_media INCLUDING DEFAULTS INCLUDING CONSTRAINTS)")
            admin.execute("ALTER TABLE attachments ADD COLUMN attachment_id uuid UNIQUE DEFAULT gen_random_uuid()")
            admin.execute("CREATE TABLE prototypes (LIKE public.prototypes INCLUDING ALL)")
            admin.execute("CREATE TABLE report_drafts (LIKE public.report_drafts INCLUDING ALL)")
            admin.execute("CREATE TABLE notifications (LIKE public.notifications INCLUDING ALL)")
            yield schema
        finally:
            admin.execute(f"DROP SCHEMA {schema} CASCADE")


def test_connection():
    return connect(ADMIN, options=f"-c search_path={schema}", autocommit=True)

import subprocess
import sys
import tempfile
import time
from http.cookiejar import CookieJar
from pathlib import Path
from urllib.request import Request, urlopen, build_opener, HTTPCookieProcessor
from urllib.error import HTTPError

base = "http://127.0.0.1:18019"


def call(path, token=None, body=None, method="GET", mime="application/json"):
    headers = {"Content-Type": mime}
    if token:
        headers["Authorization"] = "Bearer " + token
    if isinstance(body, dict):
        body = json.dumps(body).encode()
    with urlopen(Request(base + path, body, headers, method=method), timeout=3) as response:
        return json.load(response)


with isolated_schema() as schema, tempfile.TemporaryDirectory() as folder:
    db = str(Path(folder) / "test.sqlite3")
    inbox = Path(folder) / "inbox"
    clock = Path(folder) / "clock"
    clock.write_text("0")
    runner = """
from pathlib import Path
from types import SimpleNamespace
from datetime import datetime, timedelta
import os, uvicorn, mailer, time, jwt, pg_config
original = pg_config.connect
def isolated(**kwargs):
    kwargs["options"] = "-c search_path=" + os.environ["TEST_SCHEMA"]
    return original(pg_config.ADMIN, **kwargs)
pg_config.connect = isolated
import main
def offset():
    return int(Path(os.environ["CLOCK"]).read_text())
class SimulatedDate(datetime):
    @classmethod
    def now(cls, tz=None):
        return datetime.now(tz) + timedelta(seconds=offset())
main.time = SimpleNamespace(time=lambda: time.time() + offset())
jwt.api_jwt.datetime = SimulatedDate
def capture(email, code, *, profile_update=False):
    if profile_update:
        assert email == "first@example.org"
    if email == "offline@example.org":
        raise OSError()
    Path(os.environ["INBOX"]).write_text(code)
mailer.deliver = capture
uvicorn.run(main.app, port=18019)
"""
    def start_server():
        process = subprocess.Popen([sys.executable, "-c", runner], cwd=Path(__file__).parent,
            env=dict(os.environ, TEST_SCHEMA=schema, ROADNEXUS_DB=db, INBOX=str(inbox), CLOCK=str(clock)))
        for _ in range(50):
            assert process.poll() is None
            try:
                if call("/health")["ok"]:
                    return process
            except OSError:
                time.sleep(.2)
        process.terminate()
        process.wait()
        raise RuntimeError("Test server did not start")

    server = start_server()
    try:
        def rejected(path, body=None, token=None):
            try:
                call(path, token, body, "POST" if body else "GET")
                raise AssertionError(path)
            except HTTPError as error:
                assert error.code == 401

        legacy = "sample-device"
        conn = test_connection()
        conn.execute("INSERT INTO devices(id,settings) VALUES (%s,%s)",
                     (hashlib.sha256(legacy.encode()).hexdigest(), '{"soundAlerts":false}'))
        conn.commit()
        rejected("/activity", token=legacy)

        def expect(path, body, status):
            try:
                call(path, body=body, method="POST")
                raise AssertionError(path)
            except HTTPError as error:
                assert error.code == status, error.code

        def send(email, mode="signup"):
            profile = dict(email=email, name="Test Driver", phone="9876543210",
                           contacts=[dict(phone="9876543211", email="second@contacts.org"),
                                     dict(phone="9876543212"), dict(email="third@contacts.org"),
                                     dict(phone="9876543213"), dict(phone="9876543214")],
                           vehicleNumber="TEST123", vehicleType="Car", vehicleName="Test",
                           vehicleColor="Blue", permanentAddress="Test City", temporaryAddress="Test City")
            assert call("/auth/send", body=dict(email=email, mode=mode), method="POST") == {"sent": True}
            return dict(email=email, mode=mode, profile=profile if mode=="signup" else None, code=inbox.read_text(), legacy=legacy)

        def verify(body):
            return call("/auth/verify", body=body, method="POST")["token"]

        expect("/auth/send", dict(email="offline@example.org", mode="signup"), 503)
        assert not conn.execute("SELECT 1 FROM email_codes").fetchone()
        expect("/auth/send", dict(email="first@example.org", mode="signin"), 404)
        first = send("first@example.org")
        expect("/auth/send", dict(email=first["email"], mode="signup"), 429)
        expect("/auth/verify", dict(first, profile=None), 422)
        expect("/auth/verify", dict(first, profile=dict(first["profile"], contacts=first["profile"]["contacts"]*2)), 422)
        token = verify(first)
        expect("/auth/send", dict(email=first["email"], mode="signup"), 409)
        rejected("/auth/verify", first)
        other = verify(send("second@example.org"))
        assert not call("/settings", token)["soundAlerts"] and call("/settings", other)["soundAlerts"]
        call("/auth/logout", token, method="POST")
        rejected("/settings", token=token)
        failures = send("third@example.org")
        for _ in range(5):
            rejected("/auth/verify", dict(failures, code=str((int(failures["code"])+1)%1000000).zfill(6)))
        expect("/auth/verify", failures, 429)
        expired = send("expired@example.org")
        conn.execute("UPDATE email_codes SET sent=sent-301")
        conn.commit()
        rejected("/auth/verify", expired)
        token = verify(send(first["email"], "signin"))
        assert not call("/settings", token)["soundAlerts"]
        assert conn.execute("SELECT count(*) FROM email_accounts").fetchone()[0] == 2
        assert conn.execute("SELECT count(*) FROM users WHERE is_verified").fetchone()[0] == 2
        conn.close()
        profile = call("/profile", token)
        assert profile["name"] == "Test Driver" and len(profile["contacts"]) == 5
        profile["name"] = "Edited"
        profile["contacts"][0]["name"] = "Primary contact"
        def profile_error(body, expected, method="PUT", path="/profile"):
            try:
                call(path, token, body, method)
                raise AssertionError("Unexpected profile change")
            except HTTPError as error:
                assert error.code == expected

        profile_error(profile, 422)
        profile_error(dict(profile, email="change@example.org"), 422, "POST", "/profile/send-code")
        assert call("/profile/send-code", token, profile, "POST")["sent"]
        confirmation = dict(profile=profile, code=inbox.read_text())
        profile_error(dict(confirmation, profile=dict(profile, name="Different")), 400)
        profile_error(dict(confirmation, code=str((int(confirmation["code"])+1)%1000000).zfill(6)), 400)
        assert call("/profile", token)["name"] == "Test Driver"
        assert call("/profile", token, confirmation, "PUT") == profile
        profile_error(confirmation, 400)
        assert call("/profile", token) == profile and call("/profile", other)["name"] == "Test Driver"
        call("/settings", token, {"soundAlerts": False}, "PUT")
        assert not call("/settings", token)["soundAlerts"]
        location = dict(latitude=20, longitude=80)
        call("/help", token, dict(category="fuel", location=location, description=""), "POST")
        payload = json.dumps(dict(incident_type="Pothole", description="Test", location=location))
        parts = ('--abc\r\nContent-Disposition: form-data; name="payload"\r\n\r\n' + payload +
                 '\r\n--abc\r\nContent-Disposition: form-data; name="media"; filename="test.jpg"'
                 '\r\nContent-Type: image/jpeg\r\n\r\ncontent\r\n--abc--\r\n')
        call("/reports", token, parts.encode(), "POST", "multipart/form-data; boundary=abc")
        def sync(who, coords=location):
            return call("/notifications/sync",who,coords,"POST")
        assert not sync(token)["nearby"]
        assert not sync(other,dict(latitude=20.005,longitude=80))["nearby"]
        result = sync(other,dict(latitude=20.004,longitude=80))
        assert 440 < result["nearby"][0]["metres"] < 450
        assert len(result["items"])==1 and result["items"][0]["kind"]=="Hazard"
        alert = result["items"][0]
        assert not alert["is_read"] and sync(other)["items"]==[alert]
        try:
            call("/notifications/read",token,dict(ids=[alert["id"]]),"PUT")
            raise AssertionError("Wrong account marked read")
        except HTTPError as error:
            assert error.code==404
        call("/notifications/read",other,dict(ids=[alert["id"]]),"PUT")
        assert sync(other)["items"][0]["is_read"]
        call("/settings",other,dict(hazardAlerts=False),"PUT")
        assert not sync(other)["nearby"] and not sync(other)["items"]
        call("/settings",other,dict(hazardAlerts=True),"PUT")
        call("/settings",token,dict(anonymousSharing=False,soundAlerts=False),"PUT")
        assert not sync(other)["nearby"] and not sync(other)["items"]
        call("/settings",token,dict(anonymousSharing=True,soundAlerts=False),"PUT")
        assert {n["kind"] for n in sync(token)["items"]}=={"Help","Report"}
        with test_connection() as check:
            check.execute("UPDATE incident_reports SET status='Resolved'")
        assert not sync(other)["nearby"] and not sync(other)["items"]
        print("Nearby two-account alerts, distance, deduplication, settings and read isolation passed")
        rows = call("/activity", token)
        assert len(rows) == 2 and rows[0]["files"] == 1 and not call("/activity", other)
        conn = test_connection()
        assert conn.execute("SELECT content FROM attachments").fetchone()[0] == b"content"
        conn.close()
        import cv2
        import numpy as np
        blank = cv2.imencode(".jpg", np.full((320,480,3),120,np.uint8))[1].tobytes()
        def scan(path, auth, keep=False):
            meta = json.dumps(dict(location, keep=keep))
            form = parts.replace(payload,meta).replace('name="media"', 'name="image"').encode()
            return call(path, auth, form.replace(b'content\r\n--abc',blank+b'\r\n--abc'), "POST", "multipart/form-data; boundary=abc")
        assert scan("/reports/analyze",token) == {"detected":False}
        phone = scan("/reports/analyze",token,True)
        assert phone["image"].startswith("data:image/jpeg") and phone["ai_confidence"] is None
        call("/reports/drafts/"+phone["id"],token,method="DELETE")
        pair = call("/prototypes",token,method="POST")
        key = scan("/prototypes/capture",pair["token"])["id"]
        assert call("/prototypes",token)[0]["prototype_id"] == pair["prototype_id"]
        assert not call("/prototypes",other)
        call("/prototypes/"+pair["prototype_id"],token,method="DELETE")
        try:
            scan("/prototypes/capture",pair["token"])
            raise AssertionError("Revoked prototype accepted")
        except HTTPError as error:
            assert error.code==401
        assert not call("/reports/drafts", other)
        assert call("/reports/drafts",token)[0]["id"] == key
        assert "Draft" in {n["kind"] for n in sync(token)["items"]}
        path = "/reports/drafts/"+key
        try:
            call(path,other)
            raise AssertionError("Another account could open the photo")
        except HTTPError as error:
            assert error.code==404
        assert call(path,token)["prototype_id"] == pair["prototype_id"]
        edited = dict(json.loads(payload),severity="High",incident_type="Debris",draft_id=key,nearby_landmark="Test bridge",location_address="Test street")
        assert call(path,token,edited,"PUT")["nearby_landmark"] == "Test bridge"
        assert call(path,token)["severity"] == "High"
        final = parts.split('\r\n--abc\r\nContent-Disposition: form-data; name="media"')[0].replace(payload,json.dumps(edited))+"\r\n--abc--\r\n"
        call("/reports",token,final.encode(),"POST","multipart/form-data; boundary=abc")
        try:
            call("/reports",token,final.encode(),"POST","multipart/form-data; boundary=abc")
            raise AssertionError("Duplicate draft submission")
        except HTTPError as error:
            assert error.code==404
        assert not call("/reports/drafts",token)
        with test_connection() as check:
            assert check.execute("SELECT count(*) FROM incident_reports JOIN incident_media USING(report_id) WHERE capture_source='Prototype' AND (location)[0]=80 AND (location)[1]=20").fetchone()[0]==1
        for period in ("all","30","7"):
            overview = call("/dashboard?days="+period,token)
            assert sum(c["total"] for c in overview["counts"]) == 3
            assert overview["recent"][0]["severity"] == "High"
            assert overview["recent"][0]["title"] == "Debris"
        assert call("/dashboard",other) == {"counts":[],"recent":[]}
        call("/settings",token,dict(activityUpdates=False,emergencyUpdates=False),"PUT")
        assert not sync(token)["items"]
        print("Dashboard periods, severity, privacy and notification preferences passed")
        print("Camera, prototype, draft and final report tests passed")
        for path, expected in [("/activity", 401), ("/help", 422)]:
            try:
                call(path) if path == "/activity" else call(path, token, {}, "POST")
                raise AssertionError(path)
            except HTTPError as error:
                assert error.code == expected
        # Browser sessions use an HttpOnly cookie, never a JS-visible JWT.
        cookies = CookieJar()
        client = build_opener(HTTPCookieProcessor(cookies))

        def browser(path, body=None):
            headers = {"X-RoadNexus-Web": "1", "Content-Type": "application/json"}
            payload = json.dumps(body).encode() if body is not None else None
            with client.open(Request(base + path, payload, headers), timeout=4) as response:
                return json.load(response)

        browser_login = send("web@example.org")
        assert browser("/auth/verify", browser_login)["token"] is None
        assert next(iter(cookies)).has_nonstandard_attr("HttpOnly")
        assert browser("/auth/session")["email"] == browser_login["email"]
        assert browser("/auth/logout", {})["ok"] and not list(cookies)

        server.terminate()
        server.wait()
        server = start_server()
        assert call("/auth/session", token)["email"] == first["email"]
        day = 86400
        clock.write_text(str(6 * day))
        with urlopen(Request(base + "/auth/session", headers={"Authorization": "Bearer " + token})) as response:
            renewed = response.headers["X-Session-Token"]
            assert renewed and renewed != token
        clock.write_text(str(8 * day))
        rejected("/auth/session", token=other)
        assert call("/auth/session", renewed)["email"] == first["email"]
        clock.write_text(str(15 * day + 1))
        rejected("/auth/session", token=renewed)
        print("RoadNexus API and seven-day session tests passed")
    finally:
        server.terminate()
        server.wait()

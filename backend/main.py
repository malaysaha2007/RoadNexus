import hashlib
import json
import base64
import hmac
import mailer
import reporting
import inbox
import navigation
import time
import os
import secrets
from psycopg import OperationalError
from psycopg.rows import dict_row
from pg_config import connect
import jwt
from starlette.requests import Request as HttpRequest
from pathlib import Path
from typing import Literal

from fastapi import Depends, FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field, model_validator

JWT_KEY_FILE = Path(__file__).resolve().parent / ".jwt-key"
app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origin_regex=r"http://(localhost|127\.0\.0\.1):\d+",
                   allow_origins=[os.environ["ROADNEXUS_WEB_ORIGIN"]] if os.getenv("ROADNEXUS_WEB_ORIGIN") else [],
                   allow_credentials=True, allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
                   allow_headers=["Authorization", "Content-Type", "X-RoadNexus-Web"])

IDLE_SECONDS = 7 * 24 * 60 * 60
COOKIE = "roadnexus_session"
ISSUER = "roadnexus-api"


def signing_key():
    key = os.getenv("ROADNEXUS_JWT_SECRET")
    if key or os.name != "nt":
        if not key or len(key) < 32:
            raise RuntimeError("Set ROADNEXUS_JWT_SECRET to at least 32 random characters.")
        return key.encode()
    import win32crypt
    # Persist across Uvicorn restarts, encrypted for the Windows user running this app.
    path = JWT_KEY_FILE
    if not path.exists():
        blob = win32crypt.CryptProtectData(secrets.token_bytes(32), "RoadNexus JWT", None, None, None, 1)
        try:
            with path.open("xb") as output:
                output.write(blob)
        except FileExistsError:
            pass
    return win32crypt.CryptUnprotectData(path.read_bytes(), None, None, None, 1)[1]


JWT_KEY = signing_key()

def connection():
    # libpq applies the timeout separately to each resolved address.
    try:
        database = connect(row_factory=dict_row, autocommit=True, connect_timeout=4,
                           options="-c search_path=roadnexus_app,public")
    except OperationalError as exc:
        raise HTTPException(503, "Database unavailable. Please retry.") from exc
    with database as db:
        yield db


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def issue_session(request, response, owner, sid, now):
    token = jwt.encode({"iss": ISSUER, "sub": owner, "jti": sid, "iat": now,
                        "exp": now + IDLE_SECONDS}, JWT_KEY, algorithm="HS256")
    response.headers["Cache-Control"] = "no-store"
    if request.headers.get("X-RoadNexus-Web") == "1":
        response.set_cookie(COOKIE, token, max_age=IDLE_SECONDS, httponly=True,
                            secure=bool(os.getenv("RENDER")) or request.url.scheme == "https", samesite="strict")
    else:
        response.headers["X-Session-Token"] = token
        return token


def device(request: HttpRequest, response: Response,
           auth: HTTPAuthorizationCredentials | None = Depends(HTTPBearer(auto_error=False)),
           db=Depends(connection)):
    token = auth.credentials if auth else None
    if request.headers.get("X-RoadNexus-Web") == "1":
        token = request.cookies.get(COOKIE)
    try:
        claims = jwt.decode(token or "", JWT_KEY, algorithms=["HS256"], issuer=ISSUER,
                            options={"require": ["exp", "iat", "sub", "jti"]})
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Sign in again") from None
    now = int(time.time())
    with db.transaction():
        row = db.execute("""SELECT d.*, s.id AS session_id, a.email AS account_email, a.user_id FROM sessions s
            JOIN devices d ON d.id=s.owner JOIN email_accounts a ON a.owner=s.owner
            WHERE s.id=%s AND s.owner=%s AND s.expires>%s FOR UPDATE OF s""",
            (digest(claims["jti"]), claims["sub"], now)).fetchone()
        if row is None:
            raise HTTPException(401, "Sign in again")
        if request.url.path not in ("/auth/logout", "/reports/drafts", "/notifications/sync", "/prototypes") and not request.url.path.startswith("/road/"):
            db.execute("UPDATE sessions SET expires=%s WHERE id=%s", (now + IDLE_SECONDS, row["session_id"]))
            issue_session(request, response, row["id"], claims["jti"], now)
    return row


@app.get("/auth/session")
def restore(user=Depends(device)):
    return {"email": user["account_email"]}


@app.get("/health")
def health(db=Depends(connection)):
    db.execute("SELECT id FROM devices LIMIT 1")
    return {"ok": True}



# A restart invalidates outstanding codes. This local server runs one worker.
OTP_KEY = secrets.token_bytes(32)


class EmailLogin(BaseModel):
    email: str = Field(max_length=254, pattern=r"^[a-z0-9_+.-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$")

    @model_validator(mode="after")
    def validate_address(self):
        local, domain = self.email.split("@")
        if len(local) > 64 or ".." in local or local.startswith(".") or local.endswith("."):
            raise ValueError("Invalid address")
        if domain in ("gmail.com", "googlemail.com"):
            local = local.split("+")[0].replace(".", "")
            if not local:
                raise ValueError("Invalid Gmail address")
            self.email = local + "@gmail.com"
        return self


class Contact(BaseModel):
    name: str = Field(default="", max_length=80)
    phone: str = Field(default="", pattern=r"^([6-9][0-9]{9})?$")
    email: str = Field(default="", max_length=254, pattern=r"^([^\s@]+@[^\s@]+\.[^\s@]+)?$")


class Profile(BaseModel):
    model_config = {"str_strip_whitespace": True}
    name: str = Field(min_length=1, max_length=80)
    email: str = Field(max_length=254)
    phone: str = Field(pattern=r"^[6-9][0-9]{9}$")
    contacts: list[Contact] = Field(min_length=1, max_length=5)
    vehicleType: str = Field(min_length=1, max_length=40)
    vehicleName: str = Field(min_length=1, max_length=80)
    vehicleNumber: str = Field(min_length=5, max_length=24)
    vehicleColor: str = Field(min_length=1, max_length=40)
    permanentAddress: str = Field(min_length=1, max_length=400)
    temporaryAddress: str = Field(min_length=1, max_length=400)
    photo: str = Field(default="", max_length=500000)

    @model_validator(mode="after")
    def validate_profile(self):
        self.email = EmailLogin(email=self.email.lower()).email
        phones, emails = {self.phone}, {self.email}
        for index, contact in enumerate(self.contacts):
            if not (contact.phone or contact.email) or (index == 0 and not (contact.phone and contact.email)):
                raise ValueError("Missing emergency contact details")
            if contact.email:
                contact.email = EmailLogin(email=contact.email.lower()).email
            if contact.phone in phones or contact.email in emails:
                raise ValueError("Duplicate contact")
            if contact.phone:
                phones.add(contact.phone)
            if contact.email:
                emails.add(contact.email)
        if self.photo:
            raw = base64.b64decode(self.photo, validate=True)
            if not raw.startswith(bytes.fromhex("ffd8ff")) or not raw.endswith(bytes.fromhex("ffd9")):
                raise ValueError("Expected JPEG photo")
        return self


class LoginRequest(EmailLogin):
    mode: Literal["signin", "signup"]


def check_mode(db, body):
    exists = db.execute("SELECT owner FROM email_accounts WHERE email=%s", (body.email,)).fetchone()
    if body.mode == "signin" and not exists:
        raise HTTPException(404, "No account found for this email. Create an account to continue.")
    if body.mode == "signup" and exists:
        raise HTTPException(409, "This email already has an account. Sign in to continue.")
    return exists


class Verification(LoginRequest):
    profile: Profile | None = None
    code: str = Field(pattern=r"^[0-9]{6}$")
    legacy: str | None = Field(default=None, max_length=64)


def signature(address, code):
    return hmac.new(OTP_KEY, f"{address}:{code}".encode(), "sha256").hexdigest()


@app.post("/auth/send")
def send_code(body: LoginRequest, db=Depends(connection)):
    return issue_code(db, body.email, body.mode + body.email, login=body)


def issue_code(db, address, context, login=None):
    now = int(time.time())
    key = address if login else "profile:" + address
    code = f"{secrets.randbelow(1000000):06d}"
    tag = signature(context, code)
    with db.transaction():
        db.execute("SELECT pg_advisory_xact_lock(801001)")
        if login:
            check_mode(db, login)
        db.execute("DELETE FROM deliveries WHERE sent<=%s", (now - 86400,))
        db.execute("DELETE FROM email_codes WHERE sent<=%s", (now - 300,))
        last = db.execute("SELECT sent, failures FROM email_codes WHERE email=%s", (key,)).fetchone()
        if last and (now - last["sent"] < 60 or last["failures"] >= 5):
            wait = (300 if last["failures"] >= 5 else 60) - (now - last["sent"])
            raise HTTPException(429, f"Try again in {wait} seconds.")
        if db.execute("SELECT count(*) FROM deliveries").fetchone()["count"] >= 400 or db.execute(
            "SELECT count(*) FROM deliveries WHERE email=%s AND sent>%s", (address, now - 3600)
        ).fetchone()["count"] >= 5:
            raise HTTPException(429, "Email limit reached. Try again later.")
        db.execute("INSERT INTO email_codes(email,signature,sent) VALUES (%s,%s,%s) ON CONFLICT(email) DO UPDATE SET signature=excluded.signature,sent=excluded.sent,failures=0",
                   (key, tag, now))
        reservation = db.execute("INSERT INTO deliveries(email,sent) VALUES (%s,%s) RETURNING id", (address, now)).fetchone()["id"]
    try:
        mailer.deliver(address, code, profile_update=login is None)
    except Exception as exc:
        with db.transaction():
            db.execute("DELETE FROM email_codes WHERE email=%s AND signature=%s", (key, tag))
            db.execute("DELETE FROM deliveries WHERE id=%s", (reservation,))
        message = ("Gmail is not configured. Run mailer.py in the backend environment."
                   if isinstance(exc, FileNotFoundError) else "Email delivery failed. Please try again later.")
        raise HTTPException(503, message) from None
    return {"sent": True}


def consume_code(db, key, context, code, now, invalid_status=401):
    # Run inside the same write transaction as the action being verified.
    row = db.execute("SELECT * FROM email_codes WHERE email=%s FOR UPDATE", (key,)).fetchone()
    if not row or row["sent"] <= now - 300:
        raise HTTPException(invalid_status, "Code expired or already used. Request a new code.")
    if row["failures"] >= 5:
        raise HTTPException(429, "Five attempts used. Wait for the code to expire.")
    if not hmac.compare_digest(row["signature"], signature(context, code)):
        db.execute("UPDATE email_codes SET failures=failures+1 WHERE email=%s", (key,))
        return HTTPException(invalid_status, "Incorrect code. Check your latest email.")
    db.execute("DELETE FROM email_codes WHERE email=%s", (key,))


@app.post("/auth/verify")
def verify(body: Verification, request: HttpRequest, response: Response, db=Depends(connection)):
    response.headers["Cache-Control"] = "no-store"
    now, address = int(time.time()), body.email
    with db.transaction():
        error = consume_code(db, address, body.mode + address, body.code, now)
        if not error:
            account = check_mode(db, body)
            if account:
                owner = account["owner"]
            else:
                if not body.profile or body.profile.email != address:
                    raise HTTPException(422, "Complete your profile with the verified email.")
                old = db.execute("""SELECT id FROM devices WHERE id=%s AND NOT EXISTS
                    (SELECT 1 FROM accounts WHERE owner=devices.id) AND NOT EXISTS
                    (SELECT 1 FROM email_accounts WHERE owner=devices.id)""",
                    (digest(body.legacy or ""),)).fetchone()
                owner = old["id"] if old else secrets.token_hex(32)
                if not old:
                    db.execute("INSERT INTO devices(id) VALUES (%s)", (owner,))
                db.execute("UPDATE devices SET profile=%s WHERE id=%s", (body.profile.model_dump_json(), owner))
                profile = body.profile
                uid = db.execute("""INSERT INTO users(email,full_name,phone,profile_image,is_verified)
                    VALUES (%s,%s,%s,%s,true) RETURNING user_id""",
                    (address, profile.name, profile.phone, profile.photo or None)).fetchone()["user_id"]
                db.execute("INSERT INTO email_accounts VALUES (%s,%s,%s)", (address, owner, uid))
            db.execute("DELETE FROM sessions WHERE expires<=%s", (now,))
            sid = secrets.token_urlsafe(32)
            db.execute("INSERT INTO sessions VALUES (%s,%s,%s)", (digest(sid), owner, now + IDLE_SECONDS))
            token = issue_session(request, response, owner, sid, now)
    if error:
        raise error
    return {"token": token, "email": address}


@app.post("/auth/logout")
def logout(response: Response, user=Depends(device), db=Depends(connection)):
    with db.transaction():
        db.execute("DELETE FROM sessions WHERE id=%s", (user["session_id"],))
    response.delete_cookie(COOKIE, httponly=True, samesite="strict")
    return {"ok": True}


class Settings(BaseModel):
    activityUpdates: bool = True
    emergencyUpdates: bool = True
    hazardAlerts: bool = True
    soundAlerts: bool = True
    vibrationAlerts: bool = True
    nearbyVehicleAlerts: bool = True
    anonymousSharing: bool = True
    hazardDistance: Literal[500, 1000, 2000, 2500, 5000] = 500
    appearance: Literal["Light", "Dark", "System"] = "Dark"
    mapAppearance: Literal["Light", "Dark"] = "Dark"
    units: Literal["Metric", "Imperial"] = "Metric"
    peerVisible: bool = True
    voiceLanguage: Literal["English", "Hindi", "Bengali"] = "English"
    voiceSpeed: Literal["Slow", "Normal", "Fast"] = "Normal"
    textSize: Literal["Standard", "Large"] = "Standard"
    voiceNavigation: bool = False
    voiceHazards: bool = True
    criticalOnly: bool = False
    keepAwake: bool = True
    minimalDrive: bool = True
    autoDrive: bool = False
    recalculate: bool = False
    avoidTolls: bool = False
    avoidHighways: bool = False
    preferFewerHazards: bool = False
    aiDetection: bool = True
    autoCapture: bool = True
    attachGps: bool = True
    aiDescription: bool = True
    hazardCategories: list[str] = Field(default_factory=lambda: ["Pothole","Debris","Roadblock","Accident","Fire / Smoke","Other Hazard","Traffic Jam","Vehicle Breakdown"], max_length=16)
    sosLocation: bool = True
    sosMessage: str = Field(default="I need assistance. Please contact me.", min_length=1, max_length=500)


class ProfileConfirmation(BaseModel):
    profile: Profile
    code: str = Field(pattern=r"^[0-9]{6}$")


def profile_context(db, user, draft):
    account = db.execute("SELECT email FROM email_accounts WHERE owner=%s", (user["id"],)).fetchone()
    if not account or draft.email != account["email"]:
        raise HTTPException(422, "The sign-in email cannot be changed.")
    # Only the requesting session can approve this exact normalized draft.
    return "profile:" + user["session_id"] + ":" + digest(draft.model_dump_json())


@app.post("/profile/send-code")
def request_profile_change(body: Profile, user=Depends(device), db=Depends(connection)):
    context = profile_context(db, user, body)
    return issue_code(db, body.email, context)


@app.put("/profile")
def profile(body: ProfileConfirmation, user=Depends(device), db=Depends(connection)):
    with db.transaction():
        draft = body.profile
        context = profile_context(db, user, draft)
        error = consume_code(db, "profile:" + draft.email, context, body.code, int(time.time()), invalid_status=400)
        if not error:
            db.execute("""UPDATE users SET full_name=%s,phone=%s,profile_image=%s
                WHERE user_id=(SELECT user_id FROM email_accounts WHERE owner=%s)""",
                (draft.name, draft.phone, draft.photo or None, user["id"]))
            db.execute("UPDATE devices SET profile=%s WHERE id=%s", (draft.model_dump_json(), user["id"]))
    if error:
        raise error
    return draft


@app.get("/profile")
def read_profile(user=Depends(device)):
    return json.loads(user["profile"]) if user["profile"] else None


@app.get("/settings")
def preferences(user=Depends(device)):
    return Settings.model_validate_json(user["settings"] or "{}")


@app.patch("/settings")
def update_settings(body: dict, user=Depends(device), db=Depends(connection)):
    if not body or body.keys() - Settings.model_fields.keys():
        raise HTTPException(422, "Unknown preference")
    with db.transaction():
        row = db.execute("SELECT settings FROM devices WHERE id=%s FOR UPDATE", (user["id"],)).fetchone()
        try:
            updated = Settings.model_validate(json.loads(row["settings"] or "{}") | body)
        except ValueError:
            raise HTTPException(422, "Invalid preference")
        db.execute("UPDATE devices SET settings=%s WHERE id=%s", (updated.model_dump_json(), user["id"]))
    return updated


@app.put("/settings")
def settings(body: Settings, user=Depends(device), db=Depends(connection)):
    with db.transaction():
        db.execute("UPDATE devices SET settings=%s WHERE id=%s", (body.model_dump_json(), user["id"]))
    return body


class Location(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)


class Request(BaseModel):
    category: Literal["accident", "fuel", "breakdown", "fire", "personal_safety", "other"]
    location: Location
    description: str = Field(max_length=4000)


def save(db, user, kind, title, body, files=()):
    with db.transaction():
        key = db.execute("""INSERT INTO activity(owner,kind,title,description,latitude,longitude)
                            VALUES(%s,%s,%s,%s,%s,%s) RETURNING id""", (user["id"], kind, title, body.description.strip(),
                            body.location.latitude, body.location.longitude)).fetchone()["id"]
        for upload in files:
            db.execute("INSERT INTO attachments (activity_id, content) VALUES (%s,%s)", (key, upload.file.read()))
    return {"id": key}


@app.get("/help/history")
def help_history(user=Depends(device), db=Depends(connection)):
    return db.execute("""SELECT id,title,description,created,latitude,longitude
        FROM activity WHERE owner=%s AND kind='Help' ORDER BY id DESC LIMIT 20""",
        (user["id"],)).fetchall()


@app.post("/help")
def help_request(body: Request, user=Depends(device), db=Depends(connection)):
    return save(db, user, "Help", body.category.replace("_", " ").title(), body)


reporting.register(app, device, connection)
inbox.register(app, device, connection)


@app.get("/activity")
def activity(user=Depends(device), db=Depends(connection)):
    rows = db.execute("""SELECT id,kind,title,description,created,latitude,longitude,severity,
        (SELECT count(*) FROM attachments WHERE activity_id=activity.id) AS files
        FROM activity WHERE owner=%s ORDER BY id DESC LIMIT 50""", (user["id"],))
    return [dict(row) for row in rows]


@app.get("/dashboard")
def dashboard(days: Literal["7", "30", "all"] = "all", user=Depends(device), db=Depends(connection)):
    # Aggregate the full selected period while bounding the detailed history on mobile.
    return db.execute("""
        WITH filtered AS (
            SELECT id,kind,title,description,created,latitude,longitude,severity
            FROM activity WHERE owner=%s
              AND (%s='all' OR created::timestamptz >= now()-make_interval(days => %s))
        ), counts AS (
            SELECT kind,title,severity,count(*) AS total FROM filtered GROUP BY kind,title,severity
        ), recent AS (
            SELECT f.*,(SELECT count(*) FROM attachments WHERE activity_id=f.id) AS files
            FROM filtered f ORDER BY id DESC LIMIT 50
        )
        SELECT coalesce((SELECT json_agg(counts) FROM counts),'[]') AS counts,
               coalesce((SELECT json_agg(recent ORDER BY id DESC) FROM recent),'[]') AS recent
        """,(user["id"],days,0 if days=="all" else int(days))).fetchone()

import road
road.install(app, device, connection)
navigation.install(app, device, connection)

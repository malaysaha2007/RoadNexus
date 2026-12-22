import base64
import json
import time
import hashlib
import secrets
from datetime import datetime, timezone
from typing import Literal
from uuid import UUID, uuid4

from fastapi import Depends, File, Form, Header, HTTPException, UploadFile
from pydantic import AwareDatetime, BaseModel, Field, ValidationError

from detection import analyze


class Location(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)


class Capture(Location):
    capture_id: UUID = Field(default_factory=uuid4)
    captured_at: AwareDatetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    location_address: str = Field(default="", max_length=500)
    keep: bool = False


class Report(BaseModel):
    incident_type: Literal["Pothole", "Accident", "Roadblock", "Traffic Jam", "Vehicle Breakdown", "Other Hazard", "Debris", "Fire / Smoke"]
    severity: Literal["Low", "Moderate", "High", "Critical"] | None = None
    location: Location
    description: str = Field(max_length=4000, pattern=r"\S")
    location_address: str = Field(default="", max_length=500)
    nearby_landmark: str = Field(default="", max_length=200)
    draft_id: UUID | None = None


SUMMARY = """id,severity,incident_type,description,latitude,longitude,location_address,nearby_landmark,
    ai_label,ai_confidence,captured_at,prototype_id"""


def draft(db, owner, key, lock=False):
    row = db.execute(f"""SELECT {SUMMARY},image FROM report_drafts
        WHERE owner=%s AND id=%s AND report_id IS NULL""" + (" FOR UPDATE" if lock else ""),
        (owner,key)).fetchone()
    if not row:
        raise HTTPException(404, "This draft is no longer available.")
    return row


def preview(row):
    row["image"] = "data:image/jpeg;base64," + base64.b64encode(row["image"]).decode()
    return row


def capture(db, owner, payload, image, prototype=None):
    try:
        meta = Capture.model_validate_json(payload)
    except ValidationError:
        raise HTTPException(422, "Check the capture time and GPS coordinates.")
    raw = image.file.read(8*1024**2+1)
    if len(raw) > 8*1024**2:
        raise HTTPException(413, "Camera image must be under 8 MB.")
    stored = db.execute("SELECT settings FROM devices WHERE id=%s", (owner,)).fetchone()
    prefs = json.loads(stored["settings"] or "{}")
    if not prefs.get("attachGps", True):
        raise HTTPException(409, "Automatic GPS attachment is off. Use a manual report.")
    kind, description, score, label, jpeg = analyze(raw, prefs.get("aiDetection", True))
    if label and kind not in prefs.get("hazardCategories", [kind]) and not (meta.keep or prototype):
        return {"detected": False}
    if not prefs.get("aiDescription", True):
        description = ""
    if not label and not (prototype or meta.keep):
        return {"detected":False}
    with db.transaction():
        db.execute("""INSERT INTO report_drafts(owner,prototype_id,capture_id,captured_at,incident_type,
            description,latitude,longitude,location_address,ai_confidence,ai_label,image)
            VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s) ON CONFLICT(owner,capture_id) DO NOTHING""",
            (owner,prototype,meta.capture_id,meta.captured_at,kind,description,meta.latitude,
             meta.longitude,meta.location_address,score,label,jpeg))
        row = db.execute("SELECT id,report_id FROM report_drafts WHERE owner=%s AND capture_id=%s",
                         (owner,meta.capture_id)).fetchone()
        if prototype:
            return {"id":row["id"], "submitted":bool(row["report_id"])}
        return preview(draft(db,owner,row["id"]))


class Telemetry(BaseModel):
    camera: Literal["Active", "Unknown", "Error"] = "Unknown"
    gps: Literal["Active", "Unknown", "Error"] = "Unknown"
    button: Literal["Active", "Unknown", "Error"] = "Unknown"
    firmware: str | None = Field(default=None, max_length=80)


def register(app, device, connection):
    @app.post("/reports/analyze")
    def phone(payload: str=Form(), image: UploadFile=File(), user=Depends(device), db=Depends(connection)):
        return capture(db,user["id"],payload,image)

    seen = {}

    @app.post("/prototypes/heartbeat")
    def heartbeat(body: Telemetry | None = None, authorization: str=Header(), db=Depends(connection)):
        scheme, _, token = authorization.partition(" ")
        row = db.execute("SELECT prototype_id FROM prototypes WHERE token_hash=%s AND NOT revoked",
                         (hashlib.sha256(token.encode()).hexdigest(),)).fetchone()
        if scheme.lower() != "bearer" or not row:
            raise HTTPException(401, "Unpaired prototype")
        seen[row["prototype_id"]] = (time.monotonic(), (body or Telemetry()).model_dump())
        return {"ok": True}

    @app.get("/prototypes")
    def pairs(user=Depends(device), db=Depends(connection)):
        rows = db.execute("""SELECT prototype_id,created_at FROM prototypes
            WHERE owner=%s AND NOT revoked ORDER BY created_at DESC""",(user["id"],)).fetchall()

        for row in rows:
            last, metrics = seen.get(row["prototype_id"], (None, {}))
            row["telemetry"] = metrics
            row["last_seen"] = None if last is None else time.time() - (time.monotonic() - last)
            row["status"] = "Paired" if last is None else (
                "Online" if time.monotonic() - last < 65 else "Offline")
        return rows

    @app.post("/prototypes")
    def pair(user=Depends(device), db=Depends(connection)):
        token = secrets.token_urlsafe(32)
        row = db.execute("""INSERT INTO prototypes(owner,token_hash) VALUES (%s,%s) RETURNING prototype_id""",
                         (user["id"],hashlib.sha256(token.encode()).hexdigest())).fetchone()
        return {**row,"token":token}

    @app.delete("/prototypes/{key}")
    def revoke(key: UUID, user=Depends(device), db=Depends(connection)):
        db.execute("UPDATE prototypes SET revoked=true WHERE owner=%s AND prototype_id=%s",(user["id"],key))
        return {"ok":True}

    @app.post("/prototypes/capture")
    def prototype(payload: str=Form(), image: UploadFile=File(), authorization: str=Header(),
                  db=Depends(connection)):
        scheme, _, token = authorization.partition(" ")
        row = db.execute("SELECT owner,prototype_id FROM prototypes WHERE token_hash=%s AND NOT revoked",
                         (hashlib.sha256(token.encode()).hexdigest(),)).fetchone()
        if scheme.lower() != "bearer" or not row:
            raise HTTPException(401,"Unpaired prototype")
        return capture(db,row["owner"],payload,image,row["prototype_id"])

    @app.get("/reports/drafts")
    def drafts(user=Depends(device), db=Depends(connection)):
        return db.execute(f"""SELECT {SUMMARY} FROM report_drafts WHERE owner=%s AND report_id IS NULL
            ORDER BY created_at DESC LIMIT 50""",(user["id"],)).fetchall()

    @app.get("/reports/drafts/{key}")
    def read(key: UUID, user=Depends(device), db=Depends(connection)):
        return preview(draft(db,user["id"],key))

    @app.delete("/reports/drafts/{key}")
    def discard(key: UUID, user=Depends(device), db=Depends(connection)):
        db.execute("DELETE FROM report_drafts WHERE owner=%s AND id=%s AND report_id IS NULL",(user["id"],key))
        return {"ok":True}

    @app.put("/reports/drafts/{key}")
    def edit(key: UUID, body: Report, user=Depends(device), db=Depends(connection)):
        row = db.execute(f"""UPDATE report_drafts SET severity=%s,incident_type=%s,description=%s,
            latitude=%s,longitude=%s,location_address=%s,nearby_landmark=%s
            WHERE id=%s AND owner=%s AND report_id IS NULL RETURNING {SUMMARY}""",
            (body.severity,body.incident_type,body.description,body.location.latitude,body.location.longitude,
             body.location_address,body.nearby_landmark,key,user["id"])).fetchone()
        if not row:
            raise HTTPException(404,"Draft unavailable")
        return row

    @app.post("/reports")
    def submit(payload: str=Form(), media: list[UploadFile]=File(default=[]),
               user=Depends(device), db=Depends(connection)):
        try:
            body = Report.model_validate_json(payload)
        except ValidationError:
            raise HTTPException(422,"Check the incident details.")
        with db.transaction():
            data = draft(db,user["id"],body.draft_id,True) if body.draft_id else {}
            if len(media)+bool(data)>5 or sum(f.size or 0 for f in media)+len(data.get("image",b""))>25*1024**2:
                raise HTTPException(413,"Maximum five files and 25 MB total including draft photo.")
            point = body.location
            rating = body.severity or data.get("severity")
            # Preserve the driver's four-level rating separately from the three DB urgency bands.
            urgency = {"Low":"Info", "Critical":"Critical"}.get(rating, "Warning")
            aid = db.execute("""INSERT INTO activity(owner,kind,title,description,latitude,longitude,severity)
                VALUES (%s,'Report',%s,%s,%s,%s,%s) RETURNING id""",(user["id"],body.incident_type,
                body.description.strip(),point.latitude,point.longitude,rating)).fetchone()["id"]
            source = "Prototype" if data.get("prototype_id") else "Phone"
            rid = db.execute("""INSERT INTO incident_reports(user_id,incident_type,description,location,
                severity,source,capture_source,prototype_id,nearby_landmark,location_address,ai_confidence,
                ai_label,captured_at,activity_id) VALUES ((SELECT user_id FROM email_accounts WHERE owner=%s),
                %s,%s,point(%s,%s),%s,%s,%s,%s,%s,%s,%s,%s,%s,%s) RETURNING report_id""",
                (user["id"],body.incident_type,body.description.strip(),point.longitude,point.latitude,
                 urgency,source,source,data.get("prototype_id"),body.nearby_landmark,body.location_address,
                 data.get("ai_confidence"),data.get("ai_label"),data.get("captured_at"),aid)).fetchone()["report_id"]
            files = [(data["image"],"Image")] if data else []
            for upload in media:
                raw = upload.file.read()
                video = (upload.content_type or "").startswith("video/") or raw[4:8] == b"ftyp"
                files.append((raw,"Video" if video else "Image"))
            for raw,kind in files:
                key = db.execute("INSERT INTO attachments(activity_id,content) VALUES (%s,%s) RETURNING attachment_id",
                                 (aid,raw)).fetchone()["attachment_id"]
                db.execute("""INSERT INTO incident_media(report_id,attachment_id,media_url,media_type,file_size)
                    VALUES (%s,%s,%s,%s,%s)""",(rid,key,f"attachment://{key}",kind,len(raw)))
            if data:
                db.execute("UPDATE report_drafts SET report_id=%s,image=NULL WHERE id=%s",(rid,body.draft_id))
            return {"id":aid,"report_id":rid}

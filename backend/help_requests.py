"""Authenticated Help request creation, history and one-minute editing."""
from datetime import datetime, timedelta, timezone
from pathlib import PurePath
import json
import re
from typing import Literal

from fastapi import Depends, File, Form, HTTPException, UploadFile
from pydantic import BaseModel, Field, ValidationError

MAX_FILES = 5
MAX_TOTAL_BYTES = 25 * 1024 * 1024
EDIT_WINDOW = timedelta(seconds=60)

CATEGORY_TITLES = {
    "accident": "Accident / Medical",
    "fuel": "Fuel Emergency",
    "breakdown": "Roadside assistance",
    "fire": "Fire Emergency",
    "personal_safety": "Police / personal safety",
    "other": "Other Emergency",
}

TITLE_CATEGORIES = {value.lower(): key for key, value in CATEGORY_TITLES.items()}
TITLE_CATEGORIES.update({
    "accident": "accident",
    "fuel": "fuel",
    "breakdown": "breakdown",
    "fire": "fire",
    "personal safety": "personal_safety",
    "police / personal safety": "personal_safety",
    "other": "other",
})


class Location(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)


class HelpShareOptions(BaseModel):
    includePreciseLocation: bool = True
    includeLandmark: bool = True
    includeDescription: bool = True
    includeVehicleDetails: bool = True
    includeRegistration: bool = True


class HelpPayload(BaseModel):
    category: Literal["accident", "fuel", "breakdown", "fire", "personal_safety", "other"]
    location: Location
    description: str = Field(default="", max_length=4000)
    share_options: HelpShareOptions = Field(default_factory=HelpShareOptions)


def _phone_suffix(user) -> str:
    raw_profile = user.get("profile")
    if isinstance(raw_profile, dict):
        profile = raw_profile
    else:
        try:
            profile = json.loads(raw_profile or "{}")
        except (TypeError, ValueError):
            profile = {}
    digits = re.sub(r"\D", "", str(profile.get("phone") or ""))
    return digits[-4:].zfill(4) if digits else "0000"


def _read_uploads(files: list[UploadFile]) -> list[bytes]:
    if len(files) > MAX_FILES:
        raise HTTPException(413, "Attach no more than five photos or videos.")
    blobs: list[bytes] = []
    total = 0
    image_extensions = {".jpg", ".jpeg", ".png", ".gif", ".webp", ".heic", ".heif", ".avif", ".bmp"}
    video_extensions = {".mp4", ".m4v", ".mov", ".3gp", ".avi", ".mkv", ".webm", ".mpeg", ".mpg"}
    for upload in files:
        content_type = (upload.content_type or "").lower()
        extension = PurePath(upload.filename or "").suffix.lower()
        media_type_known = content_type.startswith(("image/", "video/"))
        extension_known = extension in image_extensions or extension in video_extensions
        # Some Android document providers label picked media as application/octet-stream.
        # Accept that fallback only when its filename has a known image/video extension.
        generic_type = content_type in ("", "application/octet-stream", "binary/octet-stream")
        if not media_type_known and not (generic_type and extension_known):
            raise HTTPException(415, "Only photo and video attachments are supported.")
        raw = upload.file.read(MAX_TOTAL_BYTES + 1)
        if not raw:
            raise HTTPException(422, "An attachment is empty. Choose another photo or video.")
        total += len(raw)
        if total > MAX_TOTAL_BYTES:
            raise HTTPException(413, "Attachments must total 25 MB or less.")
        blobs.append(raw)
    return blobs


def _as_utc(value) -> datetime:
    if isinstance(value, datetime):
        result = value
    else:
        result = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    return result.replace(tzinfo=timezone.utc) if result.tzinfo is None else result.astimezone(timezone.utc)


def _history_row(row: dict) -> dict:
    created = _as_utc(row["created"])
    deadline = created + EDIT_WINDOW
    remaining = max(0, int((deadline - datetime.now(timezone.utc)).total_seconds() + 0.999))
    row["editable_until"] = deadline.isoformat()
    row["edit_seconds_remaining"] = remaining
    row["can_edit"] = remaining > 0
    row["category_code"] = TITLE_CATEGORIES.get(str(row.get("title") or "").lower(), "other")
    return row


def _save_help_record(db, user, body: HelpPayload, blobs: list[bytes]):
    suffix = _phone_suffix(user)
    title = CATEGORY_TITLES[body.category]
    with db.transaction():
        # Serialize inserts for one account so same-second references remain unique.
        db.execute("SELECT id FROM devices WHERE id=%s FOR UPDATE", (user["id"],))
        now = datetime.now(timezone.utc)
        stamp = now.strftime("%H%M%S")
        row = db.execute("""
            INSERT INTO activity(owner,kind,title,description,latitude,longitude,created,help_share_options)
            VALUES (%s,'Help',%s,%s,%s,%s,%s,%s::jsonb) RETURNING id,created
        """, (user["id"], title, body.description.strip(), body.location.latitude,
              body.location.longitude, now.isoformat(), json.dumps(body.share_options.model_dump()))).fetchone()
        reference = suffix + stamp
        duplicate = db.execute("""SELECT 1 FROM activity
            WHERE owner=%s AND kind='Help' AND help_reference=%s LIMIT 1""",
            (user["id"], reference)).fetchone()
        if duplicate:
            reference += str(row["id"])
        db.execute("UPDATE activity SET help_reference=%s WHERE id=%s AND owner=%s",
                   (reference, row["id"], user["id"]))
        for blob in blobs:
            db.execute("INSERT INTO attachments(activity_id,content) VALUES (%s,%s)",
                       (row["id"], blob))
    return {"id": row["id"], "reference_id": reference, "created": row["created"],
            "editable_until": (now + EDIT_WINDOW).isoformat(), "attachment_count": len(blobs),
            "share_options": body.share_options.model_dump()}


def create_legacy(body, user, db):
    """Keep the original JSON /help endpoint compatible while issuing v5 references."""
    category = str(body.category)
    category = category if category in CATEGORY_TITLES else category.lower().replace(" ", "_")
    if category not in CATEGORY_TITLES:
        category = "other"
    payload = HelpPayload(category=category,
                          location={"latitude": body.location.latitude, "longitude": body.location.longitude},
                          description=body.description or "", share_options=HelpShareOptions())
    return _save_help_record(db, user, payload, [])


def install(app, device, connection):
    @app.get("/help/requests")
    def history(user=Depends(device), db=Depends(connection)):
        rows = db.execute("""
            SELECT a.id, a.title, a.description, a.created, a.latitude, a.longitude,
                   a.help_reference AS reference_id, a.help_share_options AS share_options,
                   (SELECT count(*) FROM attachments f WHERE f.activity_id=a.id) AS attachment_count
            FROM activity a
            WHERE a.owner=%s AND a.kind='Help'
            ORDER BY a.id DESC LIMIT 20
        """, (user["id"],)).fetchall()
        return [_history_row(dict(row)) for row in rows]

    @app.post("/help/requests")
    def create(payload: str = Form(), media: list[UploadFile] = File(default=[]),
               user=Depends(device), db=Depends(connection)):
        try:
            body = HelpPayload.model_validate_json(payload)
        except ValidationError:
            raise HTTPException(422, "Check the assistance category, description and location.")
        blobs = _read_uploads(media)
        return _save_help_record(db, user, body, blobs)

    @app.put("/help/requests/{request_id}")
    def update(request_id: int, payload: str = Form(), media: list[UploadFile] = File(default=[]),
               user=Depends(device), db=Depends(connection)):
        try:
            body = HelpPayload.model_validate_json(payload)
        except ValidationError:
            raise HTTPException(422, "Check the assistance category, description and location.")
        blobs = _read_uploads(media)

        with db.transaction():
            row = db.execute("""SELECT id,created,help_reference FROM activity
                WHERE id=%s AND owner=%s AND kind='Help' FOR UPDATE""",
                (request_id, user["id"])).fetchone()
            if not row:
                raise HTTPException(404, "This help request could not be found.")
            created = _as_utc(row["created"])
            deadline = created + EDIT_WINDOW
            if datetime.now(timezone.utc) >= deadline:
                raise HTTPException(409, "The one-minute editing window has expired. This request can no longer be changed.")
            attachment_stats = db.execute("""
                SELECT count(*) AS count, coalesce(sum(octet_length(content)), 0) AS bytes
                FROM attachments WHERE activity_id=%s
            """, (request_id,)).fetchone()
            existing_count = attachment_stats["count"]
            existing_bytes = attachment_stats["bytes"]
            if existing_count + len(blobs) > MAX_FILES:
                raise HTTPException(413, f"This request already has {existing_count} attachment(s). The total limit is five.")
            if existing_bytes + sum(map(len, blobs)) > MAX_TOTAL_BYTES:
                raise HTTPException(413, "The combined attachment size for this request cannot exceed 25 MB.")
            db.execute("""UPDATE activity SET title=%s,description=%s,latitude=%s,longitude=%s,
                help_share_options=%s::jsonb WHERE id=%s AND owner=%s AND kind='Help'""",
                (CATEGORY_TITLES[body.category], body.description.strip(), body.location.latitude,
                 body.location.longitude, json.dumps(body.share_options.model_dump()), request_id, user["id"]))
            for blob in blobs:
                db.execute("INSERT INTO attachments(activity_id,content) VALUES (%s,%s)",
                           (request_id, blob))
            attachment_count = existing_count + len(blobs)

        return {"id": request_id, "reference_id": row["help_reference"],
                "editable_until": deadline.isoformat(), "attachment_count": attachment_count,
                "share_options": body.share_options.model_dump()}

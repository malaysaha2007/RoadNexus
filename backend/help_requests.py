"""Authenticated Help request creation, history, attachments and five-minute editing."""
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import PurePath
from uuid import UUID
import base64
import json
import re
from typing import Literal

from fastapi import Depends, File, Form, HTTPException, UploadFile
from pydantic import BaseModel, Field, ValidationError, model_validator

MAX_FILES = 5
MAX_TOTAL_BYTES = 25 * 1024 * 1024
EDIT_WINDOW = timedelta(minutes=5)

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

HISTORY_PAGE_SIZE = 20
HISTORY_MAX_PAGE_SIZE = 50
HISTORY_CATEGORIES = {
    "all": (),
    "roadside": ("Roadside assistance", "Fuel Emergency"),
    "medical": ("Accident / Medical",),
    "fire": ("Fire Emergency",),
    "safety": ("Police / personal safety",),
    "other": ("Other Emergency",),
}


class Location(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)


class HelpShareOptions(BaseModel):
    includePreciseLocation: bool = False
    includeLandmark: bool = False
    includeDescription: bool = False
    includeVehicleDetails: bool = False
    includeRegistration: bool = False


class HelpPayload(BaseModel):
    category: Literal["accident", "fuel", "breakdown", "fire", "personal_safety", "other"]
    location: Location | None = None
    manual_location: str = Field(default="", max_length=120)
    description: str = Field(default="", max_length=4000)
    share_options: HelpShareOptions = Field(default_factory=HelpShareOptions)

    @model_validator(mode="after")
    def require_a_location_reference(self):
        if self.location is None and not self.manual_location.strip():
            raise ValueError("Provide GPS coordinates or a manual road / landmark description.")
        return self


@dataclass(frozen=True)
class HelpUpload:
    content: bytes
    filename: str
    content_type: str
    media_type: str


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


def _classify_media(raw: bytes):
    """Identify supported media from its bytes, not the client MIME type or filename."""
    if raw.startswith(b"\xff\xd8\xff"):
        return "image/jpeg", "image", ".jpg"
    if raw.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png", "image", ".png"
    if raw.startswith((b"GIF87a", b"GIF89a")):
        return "image/gif", "image", ".gif"
    if len(raw) >= 12 and raw[:4] == b"RIFF" and raw[8:12] == b"WEBP":
        return "image/webp", "image", ".webp"
    if len(raw) >= 12 and raw[4:8] == b"ftyp":
        brand = raw[8:12]
        if brand in {b"heic", b"heix", b"hevc", b"hevx", b"mif1", b"msf1"}:
            return "image/heic", "image", ".heic"
        if brand in {b"avif", b"avis"}:
            return "image/avif", "image", ".avif"
        if brand == b"qt  ":
            return "video/quicktime", "video", ".mov"
        if brand.startswith(b"3gp"):
            return "video/3gpp", "video", ".3gp"
        return "video/mp4", "video", ".mp4"
    if raw.startswith(b"\x1aE\xdf\xa3"):
        header = raw[:128]
        if b"webm" in header:
            return "video/webm", "video", ".webm"
        if b"matroska" in header:
            return "video/x-matroska", "video", ".mkv"
        return None
    if len(raw) >= 12 and raw[:4] == b"RIFF" and raw[8:12] == b"AVI ":
        return "video/x-msvideo", "video", ".avi"
    return None


def _safe_upload_name(value: str | None, extension: str) -> str:
    # Strip both POSIX and Windows path separators before retaining a short display name.
    basename = (value or "").replace("\\", "/").split("/")[-1]
    stem = PurePath(basename).stem
    stem = re.sub(r"[^A-Za-z0-9 _.-]+", "_", stem).strip(" ._-")[:64]
    return f"{stem or 'roadnexus-help'}{extension}"


def _read_uploads(files: list[UploadFile]) -> list[HelpUpload]:
    if len(files) > MAX_FILES:
        raise HTTPException(413, "Attach no more than five photos or videos.")
    uploads: list[HelpUpload] = []
    total = 0
    for upload in files:
        raw = upload.file.read(MAX_TOTAL_BYTES + 1)
        if not raw:
            raise HTTPException(422, "An attachment is empty. Choose another photo or video.")
        total += len(raw)
        if total > MAX_TOTAL_BYTES:
            raise HTTPException(413, "Attachments must total 25 MB or less.")
        detected = _classify_media(raw)
        if detected is None:
            raise HTTPException(415, "The selected file is not a supported image or video.")
        content_type, media_type, extension = detected
        declared_type = (upload.content_type or "").lower().split(";", 1)[0].strip()
        if declared_type.startswith(("image/", "video/")) and declared_type.split("/", 1)[0] != media_type:
            raise HTTPException(415, "The attachment content does not match its declared media type.")
        uploads.append(HelpUpload(
            content=raw,
            filename=_safe_upload_name(upload.filename, extension),
            content_type=content_type,
            media_type=media_type,
        ))
    return uploads


def _parse_removed_attachment_ids(raw: str | None) -> list[UUID]:
    try:
        values = json.loads(raw or "[]")
    except (TypeError, ValueError):
        raise HTTPException(422, "The attachment removal list is invalid.") from None
    if not isinstance(values, list) or any(not isinstance(value, str) for value in values):
        raise HTTPException(422, "The attachment removal list must be an array of attachment IDs.")
    try:
        identifiers = [UUID(value) for value in values]
    except (ValueError, TypeError, AttributeError):
        raise HTTPException(422, "The attachment removal list contains an invalid ID.") from None
    if len(identifiers) != len(set(identifiers)):
        raise HTTPException(422, "An attachment can only be selected for removal once.")
    return identifiers


def _validate_attachment_update(existing_rows, remove_ids: list[UUID], uploads: list[HelpUpload]):
    existing = {
        UUID(str(row["attachment_id"])): int(row["size_bytes"])
        for row in existing_rows
    }
    remove_set = set(remove_ids)
    if not remove_set.issubset(existing):
        # Do not reveal whether an attachment belongs to another account or does not exist.
        raise HTTPException(404, "One or more attachments are no longer available for this request.")
    remaining_sizes = [size for identifier, size in existing.items() if identifier not in remove_set]
    final_count = len(remaining_sizes) + len(uploads)
    final_size = sum(remaining_sizes) + sum(len(upload.content) for upload in uploads)
    if final_count > MAX_FILES:
        raise HTTPException(413, "A help request can contain no more than five attachments.")
    if final_size > MAX_TOTAL_BYTES:
        raise HTTPException(413, "The combined attachment size for this request cannot exceed 25 MB.")
    return final_count, final_size


def _insert_help_uploads(db, activity_id: int, uploads: list[HelpUpload]) -> None:
    for upload in uploads:
        row = db.execute(
            "INSERT INTO attachments(activity_id,content) VALUES (%s,%s) RETURNING attachment_id",
            (activity_id, upload.content),
        ).fetchone()
        db.execute(
            """INSERT INTO help_attachment_metadata(attachment_id,filename,content_type,media_type)
               VALUES (%s,%s,%s,%s)""",
            (row["attachment_id"], upload.filename, upload.content_type, upload.media_type),
        )


def _as_utc(value) -> datetime:
    if isinstance(value, datetime):
        result = value
    else:
        result = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    return result.replace(tzinfo=timezone.utc) if result.tzinfo is None else result.astimezone(timezone.utc)


def _history_filter_clause(category: str, query: str) -> tuple[str, list]:
    """Build a parameterized, account-scoped history filter. Search treats % and _ literally."""
    if category not in HISTORY_CATEGORIES:
        raise HTTPException(422, "Choose a valid Help history category.")

    clauses = ["a.owner=%s", "a.kind='Help'"]
    parameters: list = []
    titles = HISTORY_CATEGORIES[category]
    if titles:
        placeholders = ",".join(["%s"] * len(titles))
        clauses.append(f"a.title IN ({placeholders})")
        parameters.extend(titles)

    normalized_query = " ".join((query or "").split()).lower()[:120]
    if normalized_query:
        # position() gives literal substring matching (unlike LIKE, '%' and '_' are not wildcards).
        clauses.append(
            "position(%s in lower(concat_ws(' ', a.help_reference, a.id::text, "
            "a.title, a.description, a.created::text))) > 0"
        )
        parameters.append(normalized_query)
    return " AND ".join(clauses), parameters


def _history_row(row: dict) -> dict:
    created = _as_utc(row["created"])
    deadline = created + EDIT_WINDOW
    remaining = max(0, int((deadline - datetime.now(timezone.utc)).total_seconds() + 0.999))
    row["editable_until"] = deadline.isoformat()
    row["edit_seconds_remaining"] = remaining
    row["can_edit"] = remaining > 0
    row["category_code"] = TITLE_CATEGORIES.get(str(row.get("title") or "").lower(), "other")
    return row


def _stored_description(body: HelpPayload) -> str:
    description = body.description.strip()
    landmark = body.manual_location.strip()
    if landmark:
        lines = [
            line for line in description.splitlines()
            if not re.match(r"^\s*landmark\s*·", line, re.IGNORECASE)
        ]
        lines.append(f"Landmark · {landmark}")
        description = "\n".join(line for line in lines if line.strip())
    return description


def _save_help_record(db, user, body: HelpPayload, uploads: list[HelpUpload]):
    suffix = _phone_suffix(user)
    title = CATEGORY_TITLES[body.category]
    description = _stored_description(body)
    latitude = body.location.latitude if body.location else None
    longitude = body.location.longitude if body.location else None
    with db.transaction():
        # Serialize inserts for one account so same-second references remain unique.
        db.execute("SELECT id FROM devices WHERE id=%s FOR UPDATE", (user["id"],))
        now = datetime.now(timezone.utc)
        stamp = now.strftime("%H%M%S")
        row = db.execute("""
            INSERT INTO activity(owner,kind,title,description,latitude,longitude,created,help_share_options)
            VALUES (%s,'Help',%s,%s,%s,%s,%s,%s::jsonb) RETURNING id,created
        """, (user["id"], title, description, latitude,
              longitude, now.isoformat(), json.dumps(body.share_options.model_dump()))).fetchone()
        reference = suffix + stamp
        duplicate = db.execute("""SELECT 1 FROM activity
            WHERE owner=%s AND kind='Help' AND help_reference=%s LIMIT 1""",
            (user["id"], reference)).fetchone()
        if duplicate:
            reference += str(row["id"])
        db.execute("UPDATE activity SET help_reference=%s WHERE id=%s AND owner=%s",
                   (reference, row["id"], user["id"]))
        _insert_help_uploads(db, row["id"], uploads)
    return {"id": row["id"], "reference_id": reference, "created": row["created"],
            "editable_until": (now + EDIT_WINDOW).isoformat(), "attachment_count": len(uploads),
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


def _attachment_descriptor(row: dict) -> dict:
    detected = _classify_media(bytes(row.get("header") or b""))
    content_type = row.get("content_type") or (detected[0] if detected else "application/octet-stream")
    media_type = row.get("media_type") or (detected[1] if detected else "unknown")
    extension = detected[2] if detected else ""
    attachment_id = str(row["attachment_id"])
    filename = row.get("filename") or f"help-attachment-{attachment_id}{extension}"
    return {
        "id": attachment_id,
        "filename": filename,
        "content_type": content_type,
        "media_type": media_type,
        "size_bytes": int(row["size_bytes"]),
    }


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

    @app.get("/help/requests/search")
    def search_history(q: str = "", category: str = "all", limit: int = HISTORY_PAGE_SIZE,
                       offset: int = 0, user=Depends(device), db=Depends(connection)):
        if limit < 1 or limit > HISTORY_MAX_PAGE_SIZE:
            raise HTTPException(422, "History page size must be between 1 and 50.")
        if offset < 0 or offset > 1_000_000:
            raise HTTPException(422, "History page offset is invalid.")

        where, filter_parameters = _history_filter_clause(category, q)
        parameters = [user["id"], *filter_parameters]
        total_row = db.execute(
            f"SELECT count(*) AS total FROM activity a WHERE {where}", parameters
        ).fetchone()
        rows = db.execute(f"""
            SELECT a.id, a.title, a.description, a.created, a.latitude, a.longitude,
                   a.help_reference AS reference_id, a.help_share_options AS share_options,
                   (SELECT count(*) FROM attachments f WHERE f.activity_id=a.id) AS attachment_count
            FROM activity a
            WHERE {where}
            ORDER BY a.id DESC
            LIMIT %s OFFSET %s
        """, [*parameters, limit, offset]).fetchall()
        items = [_history_row(dict(row)) for row in rows]
        total = int(total_row["total"])
        return {
            "items": items,
            "total": total,
            "limit": limit,
            "offset": offset,
            "has_more": offset + len(items) < total,
        }

    @app.get("/help/requests/{request_id}/attachments")
    def attachment_list(request_id: int, user=Depends(device), db=Depends(connection)):
        rows = db.execute("""
            SELECT f.attachment_id, octet_length(f.content) AS size_bytes,
                   substring(f.content from 1 for 32) AS header,
                   m.filename, m.content_type, m.media_type
            FROM activity h
            JOIN attachments f ON f.activity_id=h.id
            LEFT JOIN help_attachment_metadata m ON m.attachment_id=f.attachment_id
            WHERE h.id=%s AND h.owner=%s AND h.kind='Help'
            ORDER BY m.created_at NULLS FIRST, f.attachment_id
        """, (request_id, user["id"])).fetchall()
        # A missing parent and an empty attachment list have the same safe response.
        return [_attachment_descriptor(dict(row)) for row in rows]

    @app.get("/help/requests/{request_id}/attachments/{attachment_id}")
    def attachment_content(request_id: int, attachment_id: UUID,
                           user=Depends(device), db=Depends(connection)):
        row = db.execute("""
            SELECT f.attachment_id, f.content, octet_length(f.content) AS size_bytes,
                   substring(f.content from 1 for 32) AS header,
                   m.filename, m.content_type, m.media_type
            FROM activity h
            JOIN attachments f ON f.activity_id=h.id
            LEFT JOIN help_attachment_metadata m ON m.attachment_id=f.attachment_id
            WHERE h.id=%s AND h.owner=%s AND h.kind='Help' AND f.attachment_id=%s
        """, (request_id, user["id"], attachment_id)).fetchone()
        if not row:
            raise HTTPException(404, "This attachment could not be found.")
        result = _attachment_descriptor(dict(row))
        result["data_uri"] = "data:" + result["content_type"] + ";base64," + base64.b64encode(row["content"]).decode("ascii")
        return result

    @app.post("/help/requests/{request_id}/attachments/{attachment_id}/remove")
    def remove_attachment(request_id: int, attachment_id: UUID,
                          user=Depends(device), db=Depends(connection)):
        """Permanently remove one attachment from a Help record owned by this user.

        This file-level action remains available after the five-minute request-edit
        window. It never edits the parent Help record or any other account's files.
        """
        with db.transaction():
            row = db.execute("""
                DELETE FROM attachments AS f
                USING activity AS h
                WHERE f.activity_id=h.id
                  AND h.id=%s AND h.owner=%s AND h.kind='Help'
                  AND f.attachment_id=%s
                RETURNING f.attachment_id
            """, (request_id, user["id"], attachment_id)).fetchone()

        if not row:
            # Keep missing, foreign-owner and non-Help attachment responses identical.
            raise HTTPException(404, "This attachment could not be found for this Help request.")
        return {"deleted": True, "attachment_id": str(row["attachment_id"])}

    @app.post("/help/requests")
    def create(payload: str = Form(), media: list[UploadFile] = File(default=[]),
               user=Depends(device), db=Depends(connection)):
        try:
            body = HelpPayload.model_validate_json(payload)
        except ValidationError:
            raise HTTPException(422, "Check the assistance category, description and location.")
        uploads = _read_uploads(media)
        return _save_help_record(db, user, body, uploads)

    @app.put("/help/requests/{request_id}")
    def update(request_id: int, payload: str = Form(),
               remove_attachment_ids: str = Form(default="[]"),
               media: list[UploadFile] = File(default=[]),
               user=Depends(device), db=Depends(connection)):
        try:
            body = HelpPayload.model_validate_json(payload)
        except ValidationError:
            raise HTTPException(422, "Check the assistance category, description and location.")
        uploads = _read_uploads(media)
        remove_ids = _parse_removed_attachment_ids(remove_attachment_ids)

        with db.transaction():
            row = db.execute("""SELECT id,created,help_reference FROM activity
                WHERE id=%s AND owner=%s AND kind='Help' FOR UPDATE""",
                (request_id, user["id"])).fetchone()
            if not row:
                raise HTTPException(404, "This help request could not be found.")
            created = _as_utc(row["created"])
            deadline = created + EDIT_WINDOW
            if datetime.now(timezone.utc) >= deadline:
                raise HTTPException(409, "The five-minute editing window has expired. This request can no longer be changed.")
            existing_rows = db.execute("""
                SELECT attachment_id, octet_length(content) AS size_bytes
                FROM attachments WHERE activity_id=%s FOR UPDATE
            """, (request_id,)).fetchall()
            attachment_count, _ = _validate_attachment_update(existing_rows, remove_ids, uploads)
            if remove_ids:
                db.execute("DELETE FROM attachments WHERE activity_id=%s AND attachment_id = ANY(%s)",
                           (request_id, remove_ids))
            db.execute("""UPDATE activity SET title=%s,description=%s,latitude=%s,longitude=%s,
                help_share_options=%s::jsonb WHERE id=%s AND owner=%s AND kind='Help'""",
                (CATEGORY_TITLES[body.category], _stored_description(body),
                 body.location.latitude if body.location else None,
                 body.location.longitude if body.location else None,
                 json.dumps(body.share_options.model_dump()), request_id, user["id"]))
            _insert_help_uploads(db, request_id, uploads)

        return {"id": request_id, "reference_id": row["help_reference"],
                "editable_until": deadline.isoformat(), "attachment_count": attachment_count,
                "share_options": body.share_options.model_dump()}

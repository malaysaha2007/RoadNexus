"""Foreground road observations. Presence is ephemeral and local to one API worker."""
import math
import threading
import time

from inbox import ACTIVE_REPORTS, REPORT_RATING
from fastapi import Depends
from pydantic import BaseModel, Field


class Observation(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    broadcast: bool = False


def offset(origin, lat, lon):
    a, b = map(math.radians, (origin.latitude, lat))
    delta = math.radians(lon - origin.longitude)
    h = math.sin((b-a)/2)**2 + math.cos(a)*math.cos(b)*math.sin(delta/2)**2
    distance = 12742000 * math.asin(math.sqrt(min(1, h)))
    bearing = math.atan2(math.sin(delta)*math.cos(b),
                         math.cos(a)*math.sin(b)-math.sin(a)*math.cos(b)*math.cos(delta))
    return distance, bearing


class Presence:
    def __init__(self):
        self.lock = threading.Lock()
        self.members = {}

    def update(self, owner, point, now):
        with self.lock:
            self.members = {key: value for key, value in self.members.items() if value[0] > now}
            self.members.pop(owner, None)
            if not point.broadcast:
                return []
            peers = []
            for key, (_, other) in self.members.items():
                distance, angle = offset(point, other.latitude, other.longitude)
                if distance <= 5000:
                    # Expose only a broad sector and distance band, never a peer ID or GPS fix.
                    peers.append(dict(sector=round(angle*4/math.pi) % 8, band=max(1, math.ceil(distance/1000))))
            self.members[owner] = (now + 30, point)
            return peers


def nearby(point, rows):
    alerts = []
    for row in rows:
        distance, angle = offset(point, row["latitude"], row["longitude"])
        if distance > 5000:
            continue
        alerts.append(dict(**row, meters=round(distance), bearing=round(math.degrees(angle)) % 360))
    alerts.sort(key=lambda item: item["meters"])
    # Relative report burden, not a probability of safety.
    weights = {"Fire / Smoke": 45, "Accident": 40, "Roadblock": 30, "Traffic Jam": 12}
    penalty = 0
    for item in alerts:
        impact = weights.get(item["title"], 18) * (1 - .75*item["meters"]/5000)
        item["impact"] = round(impact, 1)
        penalty += impact
    return dict(alerts=alerts, score=max(0, 100-round(penalty)) if alerts else None)


def install(app, device, connection):
    presence = Presence()

    @app.post("/road/nearby")
    def road(point: Observation, user=Depends(device), db=Depends(connection)):
        owner = user["id"]
        peers = presence.update(owner, point, time.monotonic())
        uid = user["user_id"]
        rows = db.execute(ACTIVE_REPORTS.format(audience="r.user_id=%s OR") + """
            SELECT r.report_id AS id, r.incident_type AS title, r.status, coalesce(rating.rating,d.severity) AS severity,
                   (r.location)[1] AS latitude, (r.location)[0] AS longitude,
                   r.reported_at AS created, r.user_id=%s AS mine, d.ai_label, d.ai_confidence
            FROM active r LEFT JOIN report_drafts d ON d.report_id=r.report_id
            """ + REPORT_RATING + """
            WHERE r.until>now() AND (r.location)[1] BETWEEN %s AND %s
              AND (r.location)[0] BETWEEN -180 AND 180
            """, (uid, uid, point.latitude-.046, point.latitude+.046)).fetchall()
        return dict(**nearby(point, rows), peers=peers)

    @app.post("/road/leave")
    def leave(user=Depends(device)):
        with presence.lock:
            presence.members.pop(user["id"], None)
        return {"ok": True}

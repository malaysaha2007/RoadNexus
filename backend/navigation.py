"""Driving directions and route-scoped reports for the single-worker API."""
import json
import math
import os
import secrets
import threading
import time
from functools import lru_cache
from urllib.parse import urlencode
from urllib.request import Request, urlopen

import numpy as np
from fastapi import Depends, HTTPException
from pydantic import BaseModel, Field

from inbox import ACTIVE_REPORTS, REPORT_RATING

SEARCH = os.getenv("ROADNEXUS_SEARCH_URL", "https://nominatim.openstreetmap.org/search")
ROUTER = os.getenv("ROADNEXUS_ROUTER_URL", "https://routing.openstreetmap.de/routed-car/route/v1/driving")
ALIASES = {"jbp": "Jabalpur, Madhya Pradesh, India", "bwn": "Bardhaman, West Bengal, India"}
lock = threading.Lock()
last_call = {}


class Point(BaseModel):
    latitude: float = Field(ge=-85, le=85)
    longitude: float = Field(ge=-180, le=180)


class Trip(BaseModel):
    start: Point
    end: Point
    avoidTolls: bool = False
    avoidHighways: bool = False


class Search(BaseModel):
    query: str = Field(min_length=2, max_length=180)


class Lookup(BaseModel):
    key: str = Field(max_length=64)


def fetch(base, suffix, **params):
    # Public services allow one request per second per application.
    with lock:
        wait = last_call.get(base, 0) + 1.05 - time.monotonic()
        if wait > 0:
            time.sleep(wait)
        last_call[base] = time.monotonic()
    request = Request(base + suffix + "?" + urlencode(params),
                      headers={"User-Agent": "RoadNexus/1.0", "Accept-Language": "en"})
    try:
        with urlopen(request, timeout=18) as response:
            return json.load(response)
    except (OSError, ValueError) as error:
        raise HTTPException(503, "Map service unavailable") from error


@lru_cache(maxsize=256)
def places(query):
    rows = fetch(SEARCH, "", q=ALIASES.get(query.lower(), query), format="jsonv2", limit=5)
    return [dict(name=row["display_name"], latitude=float(row["lat"]), longitude=float(row["lon"]))
            for row in rows]


def directions(trip):
    coords = ";".join(f"{p.longitude:.6f},{p.latitude:.6f}" for p in (trip.start, trip.end))
    result = fetch(ROUTER, "/" + coords, steps="true", overview="false", geometries="geojson",
                   radiuses="1000;1000", alternatives="true", **({"exclude": ",".join(
                       tag for tag, enabled in (("toll",trip.avoidTolls),("motorway",trip.avoidHighways)) if enabled
                   )} if trip.avoidTolls or trip.avoidHighways else {}))
    if not result.get("routes"):
        raise HTTPException(422, "No driving route found")
    choices = []
    for raw in result["routes"][:3]:
        option = parse_route(raw)
        if not any(option["path"] == other["path"] for other in choices):
            choices.append(option)
    choices.sort(key=lambda item: item["seconds"])
    return dict(**choices[0], alternatives=choices[1:])


def parse_route(route):
    path, steps = [], []
    for step in route["legs"][0]["steps"]:
        maneuver = step["maneuver"]
        points = step["geometry"]["coordinates"]
        steps.append(dict(index=max(0, len(path)-1), road=step["name"] or step.get("ref", ""),
                          kind=maneuver["type"], modifier=maneuver.get("modifier", ""),
                          exit=maneuver.get("exit"), seconds=step["duration"]))
        for lon, lat in points:
            if not path or path[-1] != [lat, lon]:
                path.append([lat, lon])
    if len(path) < 2 or len(steps) < 2:
        raise HTTPException(422, "Choose different endpoints")
    summary = route["legs"][0].get("summary") or next((step["road"] for step in steps if step["road"]), "")
    return dict(path=path, steps=steps, summary=summary, meters=route["distance"], seconds=route["duration"])


class Corridor:
    """Project reports onto road segments, including points between shape vertices."""
    def __init__(self, path):
        line = np.asarray(path, dtype=float)
        self.starts = line[:-1]
        self.delta = np.diff(line, axis=0)
        self.low = np.minimum(line[:-1], line[1:])
        self.high = np.maximum(line[:-1], line[1:])
        self.bounds = (
            float(line[:, 0].min()-.001), float(line[:, 0].max()+.001),
            float(line[:, 1].min()-.01), float(line[:, 1].max()+.01))

    def match(self, rows):
        found = []
        for row in rows:
            lat, lon = row["latitude"], row["longitude"]
            point = np.array([lat, lon])
            scale = np.array([111195, 111195 * math.cos(math.radians(lat))])
            margin = 60 / scale
            ids = np.flatnonzero(((self.low <= point + margin) &
                                  (self.high >= point - margin)).all(axis=1))
            if not len(ids):
                continue
            vector = self.delta[ids] * scale
            offset = (point - self.starts[ids]) * scale
            fraction = np.clip((offset * vector).sum(1) / (vector * vector).sum(1), 0, 1)
            distances = np.linalg.norm(offset - fraction[:, None] * vector, axis=1)
            i = distances.argmin()
            if distances[i] <= 60:
                found.append(dict(**row, segment=int(ids[i]), fraction=float(fraction[i])))
        return sorted(found, key=lambda h: (h["segment"], h["fraction"]))


def install(app, device, connection):
    routes = {}
    cache_lock = threading.Lock()

    @app.post("/road/places")
    def search(body: Search, user=Depends(device)):
        return places(body.query.strip())

    @app.post("/road/route")
    def plan(body: Trip, user=Depends(device)):
        route = directions(body)
        alternatives = route.pop("alternatives", [])
        for option in [route, *alternatives]:
            key = secrets.token_urlsafe(18)
            corridor = Corridor(option["path"])
            with cache_lock:
                while len(routes) >= 32:
                    del routes[next(iter(routes))]
                routes[key] = (user["id"], time.monotonic(), corridor)
            option["key"] = key
        return dict(**route, alternatives=alternatives)

    @app.post("/road/route-hazards")
    def hazards(body: Lookup, user=Depends(device), db=Depends(connection)):
        with cache_lock:
            now = time.monotonic()
            for key in list(routes):
                if now - routes[key][1] > 900:
                    del routes[key]
            if body.key not in routes or routes[body.key][0] != user["id"]:
                return {"expired": True}
            owner, _, corridor = routes.pop(body.key)
            routes[body.key] = (owner, now, corridor)
        uid = user["user_id"]
        rows = db.execute(ACTIVE_REPORTS.format(audience="r.user_id=%s OR") + """
            SELECT r.report_id AS id, r.incident_type AS title, r.status, coalesce(rating.rating,d.severity) AS severity,
                   (r.location)[1] AS latitude, (r.location)[0] AS longitude,
                   r.reported_at AS created, r.user_id=%s AS mine, d.ai_label, d.ai_confidence
            FROM active r LEFT JOIN report_drafts d ON d.report_id=r.report_id
            """ + REPORT_RATING + """
            WHERE r.until>now() AND (r.location)[1] BETWEEN %s AND %s
              AND (r.location)[0] BETWEEN %s AND %s
            """, (uid, uid, *corridor.bounds)).fetchall()
        return {"alerts": corridor.match(rows)}

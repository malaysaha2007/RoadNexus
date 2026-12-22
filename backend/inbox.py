"""Account-scoped inbox. Receiver positions are request data only."""
import json
from uuid import UUID

from fastapi import Depends, HTTPException
from pydantic import BaseModel, Field
from reporting import Location


class Read(BaseModel):
    ids: list[UUID] = Field(min_length=1, max_length=100)


# The database stores points as longitude, latitude. Use great-circle distance
# rather than degrees so the radius works at different latitudes.
ACTIVE_REPORTS = """
WITH active AS (
    SELECT r.report_id,r.incident_type,r.status,r.location,r.reported_at,r.user_id,a.owner AS report_owner,
      least(r.expires_at,r.reported_at +
        CASE r.incident_type WHEN 'Pothole' THEN interval '30 days'
          WHEN 'Traffic Jam' THEN interval '2 hours'
          WHEN 'Accident' THEN interval '6 hours'
          ELSE interval '24 hours' END) AS until
    FROM incident_reports r JOIN email_accounts a ON a.user_id=r.user_id
    JOIN devices sender ON sender.id=a.owner
    WHERE r.status IN ('Pending','Verified') AND r.resolved_at IS NULL
      AND r.reported_at > now()-interval '30 days'
      AND ({audience} coalesce((sender.settings::jsonb->>'anonymousSharing')::boolean,true))
)
"""

NEARBY = ACTIVE_REPORTS.format(audience='r.user_id<>%s AND') + """, distances AS (
    SELECT report_id,incident_type,status,until,
      12742000 * asin(sqrt(least(1.0,
        power(sin(radians((location)[1]-%s)/2),2)
        +cos(radians(%s))*cos(radians((location)[1]))
         *power(sin(radians((location)[0]-%s)/2),2)))) AS metres
    FROM active WHERE until>now()
)
SELECT * FROM distances WHERE metres<=%s ORDER BY metres LIMIT 30
"""


def register(app,device,connection):
    @app.post("/notifications/sync")
    def sync(point: Location, user=Depends(device), db=Depends(connection)):
        prefs = json.loads(user["settings"] or "{}")
        enabled = prefs.get("hazardAlerts",True)
        uid = user["user_id"]
        nearby = []
        with db.transaction():
            # Include earlier submissions and pending drafts on first use.
            db.execute("""INSERT INTO notifications(user_id,event_key,title,message,notification_type,created_at)
                SELECT %s,'activity:'||id,
                  CASE WHEN kind='Help' THEN 'Help request recorded' ELSE 'Report submitted' END,
                  title||' · Saved to your dashboard',kind,created::timestamptz
                FROM activity WHERE owner=%s
                ON CONFLICT(user_id,event_key) DO NOTHING""",(uid,user["id"]))
            db.execute("""INSERT INTO notifications(user_id,event_key,title,message,notification_type,created_at)
                SELECT %s,'draft:'||id,
                  CASE WHEN prototype_id IS NULL THEN 'Photo ready for review' ELSE 'Prototype capture received' END,
                  'Review the draft in Report when safely parked.','Draft',created_at
                FROM report_drafts WHERE owner=%s AND report_id IS NULL
                ON CONFLICT(user_id,event_key) DO NOTHING""",(uid,user["id"]))
            if enabled:
                rows = db.execute(NEARBY,(uid,point.latitude,point.latitude,point.longitude,prefs.get('hazardDistance',500))).fetchall()
                for row in rows:
                    distance = round(row["metres"])
                    label = "Verified" if row["status"]=="Verified" else "Unverified"
                    title = row["incident_type"]+" nearby"
                    key = "nearby:"+str(row["report_id"])
                    db.execute("""INSERT INTO notifications(user_id,event_key,report_id,title,message,
                        notification_type,expires_at) VALUES (%s,%s,%s,%s,%s,'Hazard',%s)
                        ON CONFLICT(user_id,event_key) DO NOTHING""",
                        (uid,key,row["report_id"],title,
                         f"{label} at first alert · about {distance} m away then.",row["until"]))
                    nearby.append(dict(title=title, metres=distance, status=label))
            items = db.execute("""SELECT notification_id AS id,title,message,notification_type AS kind,
                is_read,created_at FROM notifications n WHERE user_id=%s
                AND (expires_at IS NULL OR expires_at>now())
                AND (%s OR notification_type NOT IN ('Report','Draft'))
                AND (%s OR notification_type<>'Help')
                AND (notification_type<>'Draft' OR event_key IS NULL OR EXISTS (
                  SELECT 1 FROM report_drafts d WHERE d.owner=%s AND d.report_id IS NULL AND 'draft:'||d.id=n.event_key))
                AND (notification_type<>'Hazard' OR (%s AND (report_id IS NULL OR EXISTS (
                  SELECT 1 FROM incident_reports r JOIN email_accounts a ON r.user_id=a.user_id
                  JOIN devices s ON a.owner=s.id WHERE r.report_id=n.report_id
                  AND r.status IN ('Pending','Verified') AND r.resolved_at IS NULL
                  AND (r.expires_at IS NULL OR r.expires_at>now())
                  AND coalesce((s.settings::jsonb->>'anonymousSharing')::boolean,true)))))
                ORDER BY created_at DESC,notification_id LIMIT 100""",(uid,prefs.get("activityUpdates",True),
                    prefs.get("emergencyUpdates",True),user["id"],enabled)).fetchall()
        return dict(items=items, nearby=nearby, enabled=enabled)

    @app.put("/notifications/read")
    def mark(body: Read, user=Depends(device), db=Depends(connection)):
        changed = db.execute("""UPDATE notifications SET is_read=true WHERE user_id=%s
            AND notification_id=ANY(%s)""",(user["user_id"],body.ids))
        if not changed.rowcount:
            raise HTTPException(404,"Notification unavailable")
        return {"ok":True}

# The app role cannot read incident_reports.activity_id. Both writes share the
# same transaction timestamp. Only accept an unambiguous matching submission.
REPORT_RATING = """
    LEFT JOIN LATERAL (
        SELECT CASE WHEN count(*)=1 THEN max(h.severity) END AS rating
        FROM activity h
        WHERE h.owner=r.report_owner AND h.kind='Report' AND h.title=r.incident_type
          AND h.latitude=(r.location)[1] AND h.longitude=(r.location)[0]
          AND h.created=to_char(r.reported_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    ) rating ON true
"""

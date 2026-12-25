import { createContext, useContext, type ReactNode, useEffect, useRef, useState } from "react";
import { usePreferences } from "./preferences";
import { api } from "./api";
import { useInbox } from "./inbox";

export type Hazard = {
  id: string; title: string; status: string; severity: string | null; impact: number; meters: number; bearing: number;
  latitude: number; longitude: number; mine: boolean; created: string;
  ai_label: string | null; ai_confidence: number | null;
};
export type Peer = { sector: number; band: number };
type Snapshot = { alerts: Hazard[]; score: number | null; peers: Peer[] };

export function distance(meters: number) {
  return meters < 1000 ? meters + " m" : (meters / 1000).toFixed(1) + " km";
}

const RoadContext = createContext<ReturnType<typeof useRoadFeed> | null>(null);

export function RoadProvider({ children, active }: { children: ReactNode; active: boolean }) {
  const road = useRoadFeed(active);
  return <RoadContext.Provider value={road}>{children}</RoadContext.Provider>;
}

export function useRoad() {
  const road = useContext(RoadContext);
  if (!road) throw new Error("Road feed requires a signed-in account");
  return road;
}

function useRoadFeed(active: boolean) {
  const [snapshot, setSnapshot] = useState<Snapshot & { updated: number }>();
  const [failed, fail] = useState(false);
  const gps = useInbox();
  const point = gps.point;
  const {data: prefs,status} = usePreferences();
  const broadcast = (status === "ready" || status === "saving") && prefs.peerVisible;
  const ready = active && gps.ready && !!point;
  const latest = useRef(point);
  useEffect(() => { latest.current = point; }, [latest, point]);

  useEffect(() => {
    if (!ready) {
      const clear = setTimeout(() => { setSnapshot(undefined); fail(false); }, 0);
      return () => clearTimeout(clear);
    }
    let stale: ReturnType<typeof setTimeout>;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      const fix = latest.current;
      if (!fix) return;
      const start = Date.now();
      try {
        const response = await api<Snapshot>("/road/nearby", "POST", {
          latitude: fix.latitude, longitude: fix.longitude, broadcast,
        });
        if (!alive) return;
        if (Date.now() - start > 15000) throw new Error("Stale reading");
        setSnapshot({ ...response, updated: Date.now() });
        clearTimeout(stale);
        stale = setTimeout(() => { setSnapshot(undefined); fail(true); }, 20000);
        fail(false);
      } catch {
        if (!alive) return;
        setSnapshot(undefined);
        fail(true);
      }
      if (alive) timer = setTimeout(refresh, Math.max(0, 1000 - (Date.now() - start)));
    }
    void refresh();
    return () => {
      alive = false;
      clearTimeout(timer);
      clearTimeout(stale);
      void api("/road/leave", "POST").catch(() => undefined);
    };
  }, [ready, latest, broadcast]);
  const message = !ready ? "Finding your location…"
    : failed ? "Road feed unavailable. Retrying automatically…"
    : !snapshot ? "Checking nearby reports…"
    : snapshot.alerts.length ? "Based on active reports, distance and hazard type."
    : "No active reports nearby. Road conditions are unknown.";
  return { snapshot: ready && snapshot ? (prefs.nearbyVehicleAlerts ? snapshot : {...snapshot,peers:[]}) : undefined, message, failed,
    broadcast, voiceEnabled: gps.enabled, point: ready ? point : undefined };
}

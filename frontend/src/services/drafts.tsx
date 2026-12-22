import { AppState } from "react-native";
import { createContext, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "./api";
import { useInbox } from "./inbox";
import { locked } from "./appLock";
import type { IncidentType } from "@/types/report";

export type Draft = {
  severity?: import("./activity").Severity | null;
  id: string; incident_type: IncidentType; description: string;
  latitude: number; longitude: number; nearby_landmark: string; location_address: string;
  ai_label: string | null; ai_confidence: number | null; prototype_id: string | null;
  captured_at: string; image?: string;
};

export const Drafts = createContext({ rows: [] as Draft[], refresh: () => {}, unavailable: false });

export function DraftProvider({ children }: { children: ReactNode }) {
  const {ready} = useInbox();
  const [rows, setRows] = useState<Draft[]>([]);
  const [unavailable, setUnavailable] = useState(false);
  const version = useRef(0);
  const refresh = useCallback(() => {
    if (!ready || AppState.currentState !== "active" || locked()) return;
    const request = ++version.current;
    api<Draft[]>("/reports/drafts").then(list => {
      if (version.current === request) {
        setRows(list);
        setUnavailable(false);
      }
    }).catch(() => { if (version.current === request) setUnavailable(true); });
  }, [ready]);
  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 30000);
    const sub = AppState.addEventListener("change", state => { if (state === "active") refresh(); });
    return () => { clearInterval(timer); sub.remove(); };
  }, [refresh]);
  return <Drafts.Provider value={{ rows, refresh, unavailable }}>{children}</Drafts.Provider>;
}

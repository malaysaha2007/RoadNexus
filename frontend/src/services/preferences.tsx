import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { api, failure } from "./api";

export const categories = ["Pothole","Accident","Roadblock","Traffic Jam","Vehicle Breakdown","Other Hazard","Debris","Fire / Smoke"];
export const defaults = {
  activityUpdates:true, emergencyUpdates:true, hazardAlerts:true, soundAlerts:true, vibrationAlerts:true,
  nearbyVehicleAlerts:true, anonymousSharing:true, hazardDistance:500, appearance:"Dark", mapAppearance:"Dark",
  units:"Metric", peerVisible:true, voiceNavigation:false, voiceHazards:true, criticalOnly:false, keepAwake:true,
  minimalDrive:true, autoDrive:false, recalculate:false, avoidTolls:false, avoidHighways:false, preferFewerHazards:false,
  aiDetection:true, autoCapture:true, attachGps:true, aiDescription:true, hazardCategories:categories,
  sosLocation:true, sosMessage:"I need assistance. Please contact me.",
};
export type Preferences = typeof defaults;
function useStore() {
  const [data,setData] = useState(defaults);
  const [status,setStatus] = useState<"loading"|"ready"|"error"|"saving">("loading");
  const pending = useRef(false);
  const load = useCallback(() => api<Preferences>("/settings").then(
    preferences => { setData(preferences); setStatus("ready"); },
    () => setStatus("error"),
  ),[]);
  useEffect(()=>{void load();},[load]);
  const retry = useCallback(() => {
    setStatus("loading");
    return load();
  },[load]);
  async function change<K extends keyof Preferences>(key:K,value:Preferences[K]) {
    if (pending.current || status !== "ready") return;
    pending.current=true; setStatus("saving");
    try { setData(await api<Preferences>("/settings","PATCH",{[key]:value})); }
    catch (error) { failure(error); }
    finally { pending.current=false; setStatus("ready"); }
  }
  return {data,status,retry,change};
}
const Context=createContext<ReturnType<typeof useStore>|null>(null);
export function PreferencesProvider({children}:{children:ReactNode}) {
  const store=useStore();
  return <Context.Provider value={store}>{children}</Context.Provider>;
}
export function usePreferences() {
  const prefs=useContext(Context);
  if (!prefs) throw Error("Preferences require an account");
  return prefs;
}

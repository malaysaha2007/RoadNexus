import { createPreferenceQueue } from "./preferenceQueue";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { api, failure } from "./api";

export const categories = ["Pothole","Accident","Roadblock","Traffic Jam","Vehicle Breakdown","Other Hazard","Debris","Fire / Smoke"];
export const defaults = {
  activityUpdates:true, emergencyUpdates:true, hazardAlerts:true, soundAlerts:true, vibrationAlerts:true,
  nearbyVehicleAlerts:true, anonymousSharing:true, hazardDistance:500, appearance:"Dark", mapAppearance:"Dark",
  voiceLanguage:"English", voiceSpeed:"Normal", textSize:"Standard",
  units:"Metric", peerVisible:true, voiceNavigation:false, voiceHazards:true, criticalOnly:false, keepAwake:true,
  minimalDrive:true, autoDrive:false, recalculate:false, avoidTolls:false, avoidHighways:false, preferFewerHazards:false,
  aiDetection:true, autoCapture:true, attachGps:true, aiDescription:true, hazardCategories:categories,
  sosLocation:true, sosMessage:"I need assistance. Please contact me.",
};
export type Preferences = typeof defaults;
function useStore() {
  const [data,setData] = useState(defaults);
  const [status,setStatus] = useState<"loading"|"ready"|"error"|"saving">("loading");
  const [confirmed,setConfirmed] = useState(defaults);
  const queue = useRef<ReturnType<typeof createPreferenceQueue> | null>(null);
  const load = useCallback(() => {
    const writer = queue.current;
    if (!writer) return;
    return api<Preferences>("/settings").then(result => {
      if (queue.current !== writer) return;
      const preferences = {...defaults,...result};
      writer.initialize(preferences);
      setConfirmed(preferences);
      setData(preferences);
      setStatus("ready");
    }, () => {
      if (queue.current === writer) setStatus("error");
    });
  },[]);
  useEffect(() => {
    const writer = createPreferenceQueue(
      async patch => ({...defaults,...await api<Preferences>("/settings","PATCH",patch)}),
      (saved,pending) => {
        setConfirmed(saved);
        setData({...saved,...pending});
        setStatus(Object.keys(pending).length ? "saving" : "ready");
      },
      failure,
    );
    queue.current = writer;
    void load();
    return () => {
      writer.close();
      queue.current = null;
    };
  },[load]);

  const editable = status==="ready" || status==="saving";
  function change<K extends keyof Preferences>(key:K,value:Preferences[K]) {
    if (!editable || !queue.current) return Promise.resolve(false);
    setData(previous => ({...previous,[key]:value}));
    setStatus("saving");
    return queue.current.enqueue({[key]:value});
  }
  function retry() {
    setStatus("loading");
    return load();
  }
  return {data,confirmed,status,editable,retry,change};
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

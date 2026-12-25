import { Platform, Vibration } from "react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePreferences } from "./preferences";
import { hazardPhrase, speechOptions } from "./voice";
import * as Speech from "expo-speech";
import { api } from "./api";
import { guidance, locate, prepare, type Place, type Point, type Route, type Trip } from "./navigation";
import { distance, useRoad, type Hazard } from "./road";

type Match = Omit<Hazard,"meters"|"bearing"> & {segment:number; fraction:number};
type Results = {alerts: Match[]; expired?: false} | {expired: true};

function useRouteReports(trip: Trip | undefined, active: boolean) {
  const [reports,setReports] = useState<{key:string; data?: Results}>();
  useEffect(()=>{
    if (!trip || !active) return;
    const key = trip.key;
    let live = true;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      const data = await api<Results>("/road/route-hazards","POST",{key}).catch(()=>undefined);
      if (!live) return;
      setReports({key,data});
      if (!data?.expired) timer = setTimeout(poll, data ? 15000 : 5000);
    }
    void poll();
    return ()=>{live=false; clearTimeout(timer);};
  },[trip,active]);
  return trip && trip.key === reports?.key ? reports : undefined;
}

export function useNavigationGuide(focused: boolean) {
  const road = useRoad();
  const {point} = road;
  const [trip,setTrip] = useState<Trip>();
  const [options,setOptions] = useState<Trip[]>([]);
  const [origin,setOrigin] = useState<Place>();
  const [destination,setDestination] = useState<Place>();
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const {data:prefs} = usePreferences();
  const [override,toggle] = useState<boolean>();
  const voice = override ?? prefs.voiceNavigation;
  const [speechError,setSpeechError] = useState(false);
  function setVoice(enabled: boolean) {
    setSpeechError(false);
    toggle(enabled);
  }
  const [started,start] = useState(false);
  const request = useRef(0);
  const previous = useRef<number | undefined>(undefined);
  const active = focused && !!point;
  const reports = useRouteReports(trip, active);
  const [position,setPosition] = useState<{key:string; progress:number; gap:number}>();
  useEffect(()=>{
    if (!trip || !point || !focused) return;
    const match = locate(trip,point,previous.current);
    if (match.gap <= 65 && (point.accuracy ?? 0) <= 75) previous.current = match.progress;
    setPosition({key:trip.key,...match});
  },[trip,point,focused]);
  const matched = !!trip && position?.key === trip.key && !!point;
  const weak = !matched || (point?.accuracy ?? 0)>75;
  const onRoute = !weak && !!position && position.gap <= 65;
  const tracking = started && onRoute;
  const progress = tracking && position ? position.progress : 0;
  const guide = trip && guidance(trip,progress);

  const plan = useCallback(async (from: Point & {name?:string}, to: Place, navigate=false)=>{
    const version = ++request.current;
    setBusy(true); setError("");
    try {
      const coords = ({latitude,longitude}: Point) => ({latitude,longitude});
      const {alternatives=[], ...route} = await api<Route & {alternatives?:Route[]}>("/road/route","POST",{start:coords(from),end:coords(to)});
      if (version !== request.current) return false;
      previous.current = undefined;
      const choices = [route,...alternatives].map(prepare);
      setOptions(choices);
      setOrigin(from.name ? {...from,name:from.name} : undefined);
      setTrip(choices[0]); setDestination(to); start(navigate);
      return true;
    } catch {
      if (version === request.current) setError("Couldn’t get driving directions. Check your connection or choose places closer to a road.");
      return false;
    } finally {
      if (version === request.current) setBusy(false);
    }
  },[]);
  const choose = (option:Trip)=>{
    if (started || option === trip) return;
    previous.current=undefined;
    setTrip(option);
  };
  const cancel = useCallback(() => { request.current++; setBusy(false); setError(""); }, []);
  const end = () => { cancel(); setOptions([]); setOrigin(undefined); setTrip(undefined); setDestination(undefined); start(false); toggle(undefined); };

  const alerts = useMemo(()=>{
    if (!trip) return road.snapshot?.alerts ?? [];
    if (!reports?.data || reports.data.expired) return [];
    return reports.data.alerts.map(item=>{
      const i=item.segment;
      const along = trip.at[i]+item.fraction*(trip.at[i+1]-trip.at[i]);
      return {...item,meters:Math.round(along-progress)};
    }).filter(item=>item.meters>=0);
  },[trip,reports,progress,road.snapshot]);
  const status = !trip ? !road.snapshot ? road.message : ""
    : !reports ? "Checking the route for reports…"
    : !reports.data ? "Route reports unavailable. Retrying…"
    : reports.data.expired ? "Route expired. Plan again to update hazards." : "";

  const lastBuzz = useRef("");
  useEffect(()=>{
    const first=alerts[0];
    if (Platform.OS==="web" || !active || (trip && !tracking) || !prefs.vibrationAlerts ||
        !prefs.hazardAlerts || !first || first.meters>prefs.hazardDistance || first.id===lastBuzz.current) return;
    lastBuzz.current=first.id;
    Vibration.vibrate(220);
  },[active,alerts,trip,tracking,prefs]);
  const lastTurn = useRef("");
  const lastAlert = useRef("");
  const {voiceSpeed,voiceLanguage}=prefs;
  const say = useCallback((text:string,language="English")=>{
    try {
      Speech.speak(text,{...speechOptions(language,voiceSpeed),onError:()=>setSpeechError(true)});
    } catch { setSpeechError(true); }
  },[voiceSpeed]);
  const audible = voice && active && (!trip || tracking);
  useEffect(()=>{
    if (!audible) return;
    return ()=>{
      lastTurn.current=""; lastAlert.current="";
      void Speech.stop().catch(()=>undefined);
    };
  },[audible,trip]);
  useEffect(()=>{
    if (!audible) return;
    if (guide) {
      const d = guide.distance;
      const stage = guide.arrived ? "arrived" : d<=60 ? "now" : d<=200 ? "near" : d<=500 ? "soon" : "far";
      const key = guide.next.index + stage;
      if (key !== lastTurn.current) {
        lastTurn.current=key;
        const spoken = distance(d).replace(" km"," kilometres").replace(" m"," metres");
        say(guide.arrived ? "You have arrived at your destination." : "In " + spoken + ", " + guide.next.text);
      }
    }
    const first = alerts[0];
    if (road.voiceEnabled && prefs.voiceHazards && prefs.soundAlerts && prefs.hazardAlerts && first && first.meters <= prefs.hazardDistance && first.id !== lastAlert.current) {
      lastAlert.current=first.id;
      say(hazardPhrase(voiceLanguage,first.title,first.meters,!!trip),voiceLanguage);
    }
  },[audible,guide,alerts,road.voiceEnabled,trip,say,prefs,voiceLanguage]);
  return {point,trip,origin,options,choose,destination,plan,cancel,end,busy,error,voice,setVoice,speechError,
    started,start,onRoute,weak,tracking,progress,guide,alerts,status,active};
}

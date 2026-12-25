import { themedStyles, useColors } from "@/services/appTheme";
import { usePreferences } from "./preferences";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Linking, Platform, Pressable, ScrollView, Text, View, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { api, failure, signOut } from "./api";
import { useLock } from "./appLock";
import { usePosition, type Fix } from "./position";

export type Notice = { id:string; title:string; message:string; kind:string; is_read:boolean; created_at:string };
type Summary = {
  items: Notice[];
  nearby: { title:string; metres:number; status:string }[];
  enabled:boolean;
};
type InboxState = Summary & {
  point?: Fix;
  unread:number; ready:boolean; offline:boolean; checked:boolean; accuracy:number|null;
  refresh:()=>void; mark:(ids:string[])=>Promise<void>;
};
const empty: Summary = {items:[], nearby:[], enabled:true};
const Inbox = createContext<InboxState | null>(null);
export function useInbox() {
  const value = useContext(Inbox);
  if (!value) throw Error("Inbox unavailable outside the account");
  return value;
}

export function InboxProvider({children}:{children:ReactNode}) {
  const C = useColors();
  const s = useStyles();
  const {prompt} = useLock();
  const {confirmed:{hazardAlerts,hazardDistance,activityUpdates,emergencyUpdates}}=usePreferences();
  const {active, status, point, retry} = usePosition(prompt === "unlock");
  const ready = active && status === "ready" && !!point && prompt !== "unlock";
  const [summary, setSummary] = useState(empty);
  const [offline, setOffline] = useState(false);
  const [checked, setChecked] = useState(false);
  const fix = useRef<Fix | undefined>(undefined);
  const pending = useRef(false);
  const version = useRef(0);
  const refresh = useCallback(async () => {
    if (!fix.current || pending.current) return;
    pending.current = true;
    const request = ++version.current;
    try {
      const {latitude, longitude} = fix.current;
      const result = await api<Summary>("/notifications/sync","POST",{latitude,longitude});
      if (request !== version.current) return;
      setSummary(result);
      setOffline(false);
      setChecked(true);
    } catch {
      if (request === version.current) setOffline(true);
    } finally { pending.current = false; }
  }, []);
  const invalidate = useCallback(() => { version.current += 1; }, []);
  useEffect(() => { fix.current = ready ? point : undefined; }, [point,ready]);
  useEffect(() => {
    if (!ready) return;
    void refresh();
    const timer = setInterval(refresh,12000);
    return () => { clearInterval(timer); invalidate(); };
  }, [ready,refresh,invalidate,hazardAlerts,hazardDistance,activityUpdates,emergencyUpdates]);

  async function mark(ids:string[]) {
    if (!ids.length) return;
    try {
      await api("/notifications/read","PUT",{ids});
      version.current++;
      setSummary(prev => ({...prev, items:prev.items.map(item => ids.includes(item.id) ? {...item,is_read:true} : item)}));
    } catch (error) { failure(error); }
  }
  const waiting = status === "checking";
  return <Inbox.Provider value={{...summary, point: ready ? point : undefined, ready, checked, offline, refresh, mark,
    accuracy:point?.accuracy ?? null, unread:summary.items.filter(item=>!item.is_read).length}}>
    <View style={{flex:1}} pointerEvents={ready ? "auto":"none"} aria-hidden={!ready}>
      {children}
    </View>
    {!ready && <ScrollView style={s.cover} contentContainerStyle={s.content} accessibilityViewIsModal>
      <View style={s.icon}><Ionicons name="location-outline" size={34} color={C.cyan}/></View>
      <Text style={s.title}>{waiting ? "Checking your location…" : status === "permission" ?
        "Allow location to continue" : "Turn on location to continue"}</Text>
      <Text style={s.copy}>While the app is open, RoadNexus sends your location to the server for hazard alerts. In Drive Mode, peer radar shares your approximate direction and distance with nearby users when sharing is enabled.</Text>
      {waiting ? <ActivityIndicator color={C.cyan}/> : <>
        <Text style={s.copy}>{Platform.OS === "web" ?
          "Allow location in your browser’s site settings and turn on Windows or device location. Open the site on localhost or HTTPS." :
          "Enable Location Services and allow RoadNexus to use your location while using the app. If GPS is weak, move to an open area when safe."}</Text>
        <Pressable accessibilityRole="button" onPress={retry} style={s.button}>
          <Text style={s.action}>{status==="permission" ? "Allow location" : status==="off" && Platform.OS==="android" ? "Turn on location" : "Check again"}</Text>
        </Pressable>
        {Platform.OS !== "web" && <Pressable onPress={()=>Linking.openSettings().catch(failure)} style={s.link}><Text style={s.action}>Open app settings</Text></Pressable>}
      </>}
      <Pressable style={s.link} onPress={()=>signOut().catch(failure)}><Text style={s.copy}>Sign out</Text></Pressable>
    </ScrollView>}
  </Inbox.Provider>;
}

const useStyles=themedStyles(C => StyleSheet.create({
  cover:{position:'absolute',top:0,bottom:0,left:0,right:0,backgroundColor:C.background},
  content:{flexGrow:1,paddingVertical:20,justifyContent:"center",alignItems:"center",paddingHorizontal:26,gap:15},
  icon:{padding:18,borderRadius:24,backgroundColor:C.surfaceLight},
  title:{color:C.text,fontWeight:"700",fontSize:23,textAlign:"center"},
  copy:{color:C.textSecondary,fontSize:15,lineHeight:22,textAlign:"center",maxWidth:450},
  button:{padding:16,backgroundColor:C.primaryDark,borderRadius:14,width:"100%",maxWidth:380},
  action:{color:C.text,textAlign:"center",fontWeight:"700",fontSize:16},
  link:{padding:10},
}));

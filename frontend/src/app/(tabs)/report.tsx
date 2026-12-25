import { themedStyles, useColors } from "@/services/appTheme";
import { type ComponentRef, useCallback, useContext, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { api, failure } from "@/services/api";
import { useLock } from "@/services/appLock";
import { useInbox } from "@/services/inbox";
import { Drafts, type Draft } from "@/services/drafts";
import ReportHeader from "@/components/report/ReportHeader";
import ReportEditor from "@/components/report/ReportEditor";
import RoadCamera from "@/components/report/RoadCamera";

export default function ReportScreen() {
  const C = useColors();
  const s = useStyles();
  const { rows, refresh, unavailable } = useContext(Drafts);
  const { prompt } = useLock();
  const [camera, setCamera] = useState(false);
  const [draft, setDraft] = useState<Draft>();
  const [manual, setManual] = useState(0);
  const [opening, setOpening] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const stop = useCallback(() => { setCamera(false); refresh(); }, [refresh]);
  useFocusEffect(useCallback(() => {
    refresh();
    return () => setCamera(false);
  }, [refresh]));
  const review = useCallback((item?:Draft) => {
    setCamera(false); setDraft(item); refresh();
    scroll.current?.scrollTo({y:0,animated:false});
  }, [refresh]);
  async function open(id:string) {
    setOpening(true);
    try { review(await api<Draft>("/reports/drafts/"+id)); }
    catch (e) { failure(e); refresh(); }
    finally { setOpening(false); }
  }
  const {ready} = useInbox();
  const scanning = camera && !prompt && ready;
  return <KeyboardAvoidingView style={{flex:1,backgroundColor:C.background}} behavior={Platform.OS==="ios"?"padding":undefined}>
    <ScrollView ref={scroll} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
      <ReportHeader />
      {scanning ? <RoadCamera onStop={stop} onDraft={review} /> : draft ? <>
        <Pressable style={{paddingVertical:16}} onPress={()=>review()}><Text style={s.accent}>‹  Back without saving changes</Text></Pressable>
        <ReportEditor key={draft.id} draft={draft} done={()=>review()} />
      </> : <>
        <Pressable accessibilityRole="button" disabled={opening} style={s.hero} onPress={()=>setCamera(true)}>
          <Ionicons name="scan-outline" size={30} color={C.cyan} />
          <View style={{flex:1,gap:5}}>
            <Text style={s.title}>Scan with AI</Text>
            <Text style={s.copy}>Check for potholes, cracks, open manholes and possible collisions.</Text>
          </View>
          <Ionicons name="chevron-forward" color={C.text} size={18}/>
        </Pressable>
        {unavailable && <Pressable onPress={refresh}><Text style={s.note}>Couldn’t load drafts. Tap to retry.</Text></Pressable>}
        {rows.length>0 && <Text style={s.section}>Awaiting review · {rows.length}</Text>}
        {rows.map(row=><Pressable key={row.id} style={s.row} disabled={opening} onPress={()=>open(row.id)}>
          <Ionicons name={row.prototype_id?"hardware-chip-outline":"camera-outline"} color={C.cyan} size={22}/>
          <View style={{flex:1,gap:4}}>
            <Text style={s.title}>{row.description ? row.incident_type : "Review photo"}</Text>
            <Text style={s.copy}>{row.prototype_id?"Prototype":"Phone"} · {new Date(row.captured_at).toLocaleString()}</Text>
          </View>
          <Text style={s.accent}>Review</Text>
        </Pressable>)}
        <Text style={s.section}>Manual report</Text>
        <Text style={s.copy}>Use for any hazard, including traffic jams, breakdowns and roadblocks.</Text>
      </>}
      <View style={{display:scanning || draft ? "none" : "flex"}}>
        <ReportEditor key={manual} done={()=>{setManual(n=>n+1);review();}} />
      </View>
      <Text style={s.note}>Reports are saved to RoadNexus. Emergency services are not contacted.</Text>
    </ScrollView>
  </KeyboardAvoidingView>;
}
const useStyles=themedStyles(C => StyleSheet.create({
  body:{paddingHorizontal:20,paddingTop:18,paddingBottom:48},
  hero:{flexDirection:"row",alignItems:"center",gap:14,padding:18,borderRadius:19,backgroundColor:C.surfaceLight,borderColor:C.border,borderWidth:1},
  row:{flexDirection:"row",alignItems:"center",gap:12,backgroundColor:C.surface,borderRadius:14,padding:15,marginBottom:8},
  title:{fontWeight:"700",fontSize:17,color:C.text},
  copy:{color:C.textSecondary,lineHeight:20,fontSize:14},
  accent:{color:C.cyan,fontWeight:"600"},
  section:{fontWeight:"700",fontSize:20,color:C.text,marginTop:26,marginBottom:9},
  note:{textAlign:"center",color:C.textSecondary,lineHeight:20,marginTop:22},
}));

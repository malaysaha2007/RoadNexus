import { themedStyles, useColors } from "@/services/appTheme";
import { useEffect, useState } from "react";
import { Image, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { File } from "expo-file-system";
import { api, failure, notify } from "@/services/api";
import type { Draft } from "@/services/drafts";
import type { IncidentType, ReportLocation } from "@/types/report";
import { addressFor } from "./RoadCamera";
import IncidentTypeSelector from "./IncidentTypeSelector";
import SeverityPicker from "./SeverityPicker";
import type { Severity } from "@/services/activity";
import DescriptionInput from "./DescriptionInput";
import LocationCard from "./LocationCard";
import MediaUploadCard from "./MediaUploadCard";
import SubmitReportButton from "./SubmitReportButton";

type Props = { draft?: Draft; done: () => void };
export default function ReportEditor({ draft, done }: Props) {
  const C = useColors();
  const s = useStyles();
  const [type, setType] = useState<IncidentType | null>(draft?.incident_type ?? null);
  const [severity,setSeverity] = useState<Severity | null>(draft?.severity ?? null);
  const [description, setDescription] = useState(draft?.description ?? "");
  const [lat, setLat] = useState(draft?.latitude.toString() ?? "");
  const [lng, setLng] = useState(draft?.longitude.toString() ?? "");
  const [address, setAddress] = useState(draft?.location_address ?? "");
  const [landmark, setLandmark] = useState(draft?.nearby_landmark ?? "");
  const [media, setMedia] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [lookup, setLookup] = useState<ReportLocation | null>(draft && !draft.location_address ?
    { latitude:draft.latitude, longitude:draft.longitude } : null);
  const latitude = Number(lat), longitude = Number(lng);
  const valid = !!lat.trim() && !!lng.trim() && Math.abs(latitude)<=90 && Math.abs(longitude)<=180;
  const location = valid ? { latitude, longitude } : null;
  useEffect(() => {
    let active = true;
    if (lookup) addressFor(lookup.latitude,lookup.longitude).then(value => { if (active && value) setAddress(value); });
    return () => { active = false; };
  }, [lookup]);
  function changePoint(a:string,b:string) {
    setLat(a); setLng(b); setAddress(""); setLookup(null);
  }
  async function save(action:"edit"|"submit"|"discard") {
    if (busy) return;
    if (action !== "discard" && (!type || !severity || !description.trim() || !location)) {
      notify("Check report", "Select a type and severity, describe the incident and enter valid coordinates.");
      return;
    }
    const payload = { incident_type:type, severity, description:description.trim(), location,
      nearby_landmark:landmark.trim(), location_address:address.trim(), draft_id:draft?.id };
    setBusy(true);
    try {
      if (action === "submit") {
        const body = new FormData();
        body.append("payload", JSON.stringify(payload));
        for (const uri of media) {
          if (Platform.OS === "web") body.append("media", await (await fetch(uri)).blob(), "attachment");
          else body.append("media", new File(uri));
        }
        await api("/reports","POST",body);
        notify("Report submitted","View your report on the dashboard.");
      } else if (draft) {
        await api("/reports/drafts/"+draft.id,action==="edit" ? "PUT" : "DELETE",action==="edit" ? payload : undefined);
        if (action==="edit") notify("Draft saved","You can review it again before submitting.");
      }
      done();
    } catch (e) { failure(e); } finally { setBusy(false); }
  }
  return <View pointerEvents={busy ? "none" : "auto"}>
    {draft && <View style={s.panel}>
      <Text style={s.title}>{draft.ai_label ? "Possible incident detected" : "Photo needs review"}</Text>
      <Text style={s.copy}>{draft.prototype_id ? "Prototype" : "Phone"} · {new Date(draft.captured_at).toLocaleString()}</Text>
      {draft.image && <Image source={{uri:draft.image}} style={s.photo} resizeMode="contain" accessibilityLabel="Captured road scene" />}
      <Text style={s.accent}>{draft.ai_label && draft.ai_confidence != null ?
        draft.ai_label.replace(/_/g," ")+" · "+Math.round(draft.ai_confidence*100)+"% model score" : "No confident AI match. Describe what you see."}</Text>
      <Text style={s.copy}>Review while parked. Check the photo, suggested details and estimated GPS position.</Text>
    </View>}
    <Text style={s.heading}>01   Incident type</Text>
    <IncidentTypeSelector selectedType={type} onSelect={setType} />
    <Text style={s.heading}>02   Set severity</Text>
    <SeverityPicker selectedSeverity={severity} setSelectedSeverity={setSeverity} />
    <Text style={s.heading}>03   Description</Text>
    <DescriptionInput value={description} onChange={setDescription} />
    <Text style={s.heading}>04   Incident location</Text>
    {!draft && <LocationCard location={location} onLocationChange={p => {
      changePoint(String(p.latitude),String(p.longitude)); setLookup(p);
    }} />}
    <View style={{flexDirection:"row",gap:10}}>
      <View style={{flex:1}}><Text style={s.label}>Latitude</Text>
        <TextInput style={s.input} accessibilityLabel="Latitude" value={lat} placeholder="-90 to 90" placeholderTextColor={C.textSecondary}
          onChangeText={v=>changePoint(v,lng)} /></View>
      <View style={{flex:1}}><Text style={s.label}>Longitude</Text>
        <TextInput style={s.input} accessibilityLabel="Longitude" value={lng} placeholder="-180 to 180" placeholderTextColor={C.textSecondary}
          onChangeText={v=>changePoint(lat,v)} /></View>
    </View>
    <Text style={s.label}>Road or address</Text>
    <TextInput style={s.input} accessibilityLabel="Road or address" value={address} maxLength={500} placeholder="Enter road, city or area"
      placeholderTextColor={C.textSecondary} onChangeText={v=>{setLookup(null);setAddress(v);}} />
    {valid && Platform.OS !== "web" && <Pressable style={s.link} onPress={()=>setLookup(location)}><Text style={s.accent}>Look up address from GPS</Text></Pressable>}
    <Text style={s.label}>Nearby landmark · optional</Text>
    <TextInput style={s.input} accessibilityLabel="Nearby landmark" value={landmark} maxLength={200} placeholder="Bridge, junction or building"
      placeholderTextColor={C.textSecondary} onChangeText={setLandmark} />
    {!draft && <><Text style={s.heading}>05   Photos or videos</Text>
      <MediaUploadCard mediaUris={media} onMediaChange={setMedia} /></>}
    <View style={{height:20}} />
    <SubmitReportButton loading={busy} onPress={()=>save("submit")} />
    {draft && <>
      <Pressable style={s.link} onPress={()=>save("edit")}><Text style={s.accent}>Save edits for later</Text></Pressable>
      <Pressable style={s.link} onPress={()=>confirm ? save("discard") : setConfirm(true)}>
        <Text style={{color:C.red}}>{confirm ? "Tap again to delete this draft and photo" : "Discard draft"}</Text>
      </Pressable>
      {confirm && <Pressable style={s.link} onPress={()=>setConfirm(false)}><Text style={s.copy}>Cancel deletion</Text></Pressable>}
    </>}
  </View>;
}
const useStyles = themedStyles(C => StyleSheet.create({
  panel:{backgroundColor:C.surface,borderRadius:18,padding:16,gap:10},
  title:{color:C.text,fontSize:19,fontWeight:"700"},
  heading:{color:C.text,fontWeight:"700",fontSize:17,marginTop:25,marginBottom:14},
  photo:{height:258,borderRadius:12,backgroundColor:C.background},
  copy:{color:C.textSecondary,lineHeight:20},
  label:{color:C.textSecondary,marginTop:16,marginBottom:7},
  accent:{color:C.cyan,fontWeight:"600"},
  input:{backgroundColor:C.surface,borderColor:C.border,borderWidth:1,padding:14,borderRadius:12,color:C.text,fontSize:16},
  link:{paddingVertical:15,alignItems:"center"},
}));

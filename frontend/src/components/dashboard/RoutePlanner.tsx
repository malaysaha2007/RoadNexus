import { themedStyles, useColors } from "@/services/appTheme";
import { useRef, useState } from "react";
import { ActivityIndicator, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import Check from "lucide-react-native/icons/check";
import LocateFixed from "lucide-react-native/icons/locate-fixed";
import MapPin from "lucide-react-native/icons/map-pin";
import Search from "lucide-react-native/icons/search";
import ArrowDownUp from "lucide-react-native/icons/arrow-down-up";
import { api } from "@/services/api";
import type { Place, Point } from "@/services/navigation";
import type { useNavigationGuide } from "@/services/useNavigationGuide";

type Field = "from" | "to";

export default function RoutePlanner({nav, done}:{
  nav: ReturnType<typeof useNavigationGuide>; done:()=>void;
}) {
  const COLORS = useColors();
  const s = useStyles();
  const [from,setFrom] = useState(nav.origin);
  const [to,setTo] = useState(nav.destination);
  const [values,setValues] = useState({from:nav.origin?.name ?? "",to:nav.destination?.name ?? ""});
  const [field,select] = useState<Field>("to");
  const [matches,show] = useState<Place[]>([]);
  const [loading,load] = useState(false);
  const [message,tell] = useState("");
  const version = useRef(0);

  function reset(key:Field) {
    version.current++;
    select(key); show([]); tell(""); load(false);
  }
  function edit(key: Field, text:string, place?: Place) {
    reset(key);
    setValues(v=>({...v,[key]:text}));
    if (key==="from") setFrom(place);
    else setTo(place);
  }
  async function search(key:Field) {
    Keyboard.dismiss();
    reset(key);
    const query=values[key].trim();
    if (query.length<2) return tell("Enter a city, landmark or address.");
    const current = version.current;
    load(true);
    try {
      const results=await api<Place[]>("/road/places","POST",{query});
      if (current!==version.current) return;
      show(results);
      if (!results.length) tell("No places found. Include the city or district.");
    } catch {
      if (current===version.current) tell("Place search unavailable. Check your connection and try again.");
    } finally {
      if (current===version.current) load(false);
    }
  }
  const origin: Point | undefined = values.from.trim() ? from : nav.point;
  const missing = !origin ? "from" : !to ? "to" : undefined;
  async function confirm(key:Field, place:Place) {
    Keyboard.dismiss();
    edit(key,place.name,place);
    const a=key==="from" ? place : origin;
    const b=key==="to" ? place : to;
    if (a && b && await nav.plan(a,b)) done();
  }

  return <View style={{gap:14}}>
    <View style={{flexDirection:"row",alignItems:"center",gap:10}}>
      <Text style={[s.note,{flex:1}]}>Pick a destination to compare driving routes.</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Swap start and destination"
        disabled={nav.busy || !to || !origin} style={[s.icon,{opacity:to && origin ? 1:.35}]}
        onPress={()=>{
          if (!to || !origin) return;
          const reverse=from ?? {...origin,name:"Previous GPS location"};
          reset("to");setFrom(to);setTo(reverse);setValues({from:to.name,to:reverse.name});
        }}><ArrowDownUp color={COLORS.cyan} size={20}/></Pressable>
    </View>
    {(["from","to"] as const).map(key=><View key={key} style={{gap:6}}>
      <Text style={s.label}>{key==="from" ? "FROM" : "TO"}</Text>
      <View style={[s.row,field===key && {borderColor:COLORS.cyan}]}>
        <MapPin size={19} color={key==="from" ? COLORS.highlight : COLORS.cyan}/>
        <TextInput value={values[key]} accessibilityLabel={key==="from" ? "Starting place" : "Destination"}
          placeholder={key==="from" ? "Current location" : "Where to?"}
          placeholderTextColor={COLORS.textSecondary} returnKeyType="search" style={s.input}
          selectTextOnFocus maxLength={180} editable={!nav.busy}
          onFocus={()=>reset(key)} onChangeText={text=>edit(key,text)} onSubmitEditing={()=>search(key)}/>
        <Pressable accessibilityRole="button" accessibilityLabel={"Search " + key} disabled={nav.busy}
          style={s.icon} onPress={()=>search(key)}>
          {(key==="from" ? from : to) ? <Check color={COLORS.cyan}/> : <Search color={COLORS.text} size={20}/>}
        </Pressable>
      </View>
      {key==="from" && !!values.from && <Pressable disabled={nav.busy} style={s.gps} onPress={()=>edit("from","")}>
        <LocateFixed color={COLORS.highlight} size={18}/><Text style={{color:COLORS.highlight}}>Use current location</Text>
      </Pressable>}
      {field===key && matches.map((place,i)=><Pressable key={i} style={s.place} disabled={nav.busy} onPress={()=>confirm(key,place)}>
        <View style={[s.icon,{backgroundColor:COLORS.surfaceLight,borderRadius:22}]}><MapPin size={20} color={COLORS.highlight}/></View>
        <View style={{flex:1,gap:3}}>
          <Text style={[s.text,{fontWeight:"700"}]}>{place.name.split(",")[0]}</Text>
          <Text numberOfLines={2} style={s.note}>{place.name.split(",").slice(1).join(",").trim()}</Text>
        </View>
      </Pressable>)}
      {field===key && !!message && <Text style={s.note}>{message}</Text>}
    </View>)}
    {nav.busy && <Text style={s.note}>Finding roads and estimating arrival times…</Text>}
    {!matches.length && <Pressable disabled={nav.busy || loading} style={s.submit} onPress={async()=>{
      if (missing) return search(missing);
      if (origin && to && await nav.plan(origin,to)) done();
    }}>
      {nav.busy || loading ? <ActivityIndicator color={COLORS.surface}/> :
        <Text style={s.button}>{missing ? missing==="from" ? "Find starting place" : "Find destination" : "Preview route"}</Text>}
    </Pressable>}
    {!!nav.error && <Text style={s.note}>{nav.error}</Text>}
    <Text style={s.note}>Search uses OpenStreetMap Nominatim. Route endpoints are sent to OSRM for driving directions.</Text>
  </View>;
}

const useStyles=themedStyles(COLORS => StyleSheet.create({
  row:{flexDirection:"row",alignItems:"center",gap:10,paddingLeft:12,backgroundColor:COLORS.surfaceLight,borderWidth:1,borderColor:COLORS.border,borderRadius:15},
  label:{color:COLORS.textSecondary,fontWeight:"700",fontSize:12,letterSpacing:1.3},
  input:{flex:1,minWidth:0,color:COLORS.text,fontSize:16,paddingVertical:15},
  text:{color:COLORS.text,fontSize:15,lineHeight:22},
  note:{fontSize:14,lineHeight:21,color:COLORS.textSecondary},
  place:{flexDirection:"row",alignItems:"center",gap:12,paddingVertical:12,borderBottomColor:COLORS.border,borderBottomWidth:1},
  icon:{alignItems:"center",justifyContent:"center",width:46,height:48},
  submit:{borderRadius:16,backgroundColor:COLORS.cyan,alignItems:"center",justifyContent:"center",minHeight:52},
  button:{color:COLORS.onAccent,fontWeight:"800",fontSize:16},
  gps:{flexDirection:"row",alignItems:"center",gap:8,minHeight:40},
}));

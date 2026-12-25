import { themedStyles, useColors } from "@/services/appTheme";
import { useCallback, useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import SafetyAlertCard from "../home/SafetyAlertCard";
import { api, failure, useRecord } from "@/services/api";
import { distance, useRoad } from "@/services/road";
import { direction, Gauge, Radar } from "./RoadVisuals";

type Device={prototype_id:string;status:"Online"|"Offline"|"Paired"};
type Receipt={id:number;title:string;description:string;created:string;latitude:number;longitude:number};
function HelpPanel(){
  const COLORS = useColors();
  const s = useStyles();
  const history=useRecord<Receipt[]>("/help/history",10000);
  return <View style={s.card}>
    <Text style={s.title}>Emergency assistance</Text>
    <Pressable style={[s.row,s.emergency]} onPress={()=>Linking.openURL("tel:112").catch(failure)}>
      <Ionicons name="call" size={21} color={COLORS.red}/><Text style={[s.title,{color:COLORS.red}]}>Open dialer · 112 (India)</Text>
    </Pressable>
    <Pressable style={s.row} onPress={()=>router.push("/help")}>
      <Text style={[s.title,s.grow,{color:COLORS.highlight}]}>New roadside request</Text><Ionicons name="arrow-forward" color={COLORS.highlight} size={24}/>
    </Pressable>
    <Text style={s.title}>Request history</Text>
    <Text style={s.body}>RoadNexus saves requests only. No responder is dispatched or tracked.</Text>
    {history.error || !history.data?.length ? <Text style={s.body}>{history.error?"History unavailable":history.data?"No saved requests":"Loading history…"}</Text>:
      <ScrollView nestedScrollEnabled style={{maxHeight:240}}>{history.data.map(r=><View style={s.rule} key={r.id}>
        <Text style={s.strong}>#{r.id} · {r.title} · Saved</Text>
        <Text style={s.body}>{new Date(r.created).toLocaleString()}</Text>
        {!!r.description && <Text style={s.body}>{r.description}</Text>}
        {r.latitude!=null && r.longitude!=null && <Text style={s.body}>{r.latitude.toFixed(5)}, {r.longitude.toFixed(5)}</Text>}
      </View>)}</ScrollView>}
  </View>;
}

function Devices(){
  const COLORS = useColors();
  const s = useStyles();
  const [devices,set]=useState<Device[]|null>();
  useFocusEffect(useCallback(()=>{
    let active=true;
    let timer:ReturnType<typeof setTimeout>;
    async function check(){
      const result=await api<Device[]>("/prototypes").catch(()=>null);
      if(active){set(result);timer=setTimeout(check,20000);}
    }
    void check();
    return ()=>{active=false;clearTimeout(timer);};
  },[]));
  return <View style={s.card}>
    <View style={s.row}><Ionicons name="hardware-chip-outline" color={COLORS.highlight} size={22}/>
      <Text style={[s.title,s.grow]}>Device connectivity</Text>
      <Pressable accessibilityLabel="Device settings" onPress={()=>router.push("/settings")} hitSlop={10}><Ionicons name="settings-outline" size={22} color={COLORS.highlight}/></Pressable>
    </View>
    {!devices?.length ? <Text style={s.body}>{devices===null?"Unavailable · Couldn’t check devices":devices?"No paired devices":"Checking devices…"}</Text>:
      devices.map(d=><View key={d.prototype_id} style={s.row}>
        <Text style={[s.body,s.grow]}>Prototype · {d.prototype_id.slice(-6)}</Text>
        <Text style={[s.strong,{color:d.status==="Online"?COLORS.green:d.status==="Offline"?COLORS.red:COLORS.orange}]}>{d.status??"Paired"}</Text>
      </View>)}
    {!!devices?.length && <Text style={s.body}>Paired devices show online after a check-in and offline after 65 seconds of silence.</Text>}
  </View>;
}

export default function RoadAssistant(){
  const COLORS = useColors();
  const actions=[
  ["Smart Report","camera-outline",COLORS.highlight],["Get Help","medkit-outline",COLORS.red],
] as const;


  const s = useStyles();
  const [focused,setFocused]=useState(false);
  const [help,setHelp]=useState(false);
  const [info,setInfo]=useState(false);
  const [details,setDetails]=useState(false);
  const [all,setAll]=useState(false);
  const [clock,tick]=useState(()=>Date.now());
  useFocusEffect(useCallback(()=>{setFocused(true);return ()=>setFocused(false);},[]));
  useEffect(()=>{
    if(!focused)return;
    const timer=setInterval(()=>tick(Date.now()),1000);
    return ()=>clearInterval(timer);
  },[focused]);
  const road=useRoad(), data=road.snapshot;
  const alerts=data?.alerts??[],score=data?.score??null;
  const age=data?Math.max(0,Math.floor((clock-data.updated)/1000)):0;
  return <>
    <View style={s.row}>
      <View style={s.grow}>
        <Text style={s.brand}>ROADNEXUS</Text>
        <Text style={[s.status,{color:data && age<5?COLORS.green:COLORS.orange}]}>●  {data ? (age<5?"Live":"Delayed")+"  ·  "+(age<2?"just now":age+"s ago"):road.failed?"Reconnecting":"Connecting"}</Text>
      </View>
      <Pressable accessibilityLabel="Notifications" style={s.button} onPress={()=>router.push("/notifications")}><Ionicons name="notifications-outline" size={22} color={COLORS.text}/></Pressable>
    </View>
    <View style={s.row}>{actions.map(([title,icon,color],i)=>
      <Pressable key={title} style={({pressed})=>[s.action,pressed&&{opacity:.65}]} onPress={()=>{
        if(!i) router.push("/report");
        else setHelp(!help);
      }}>
        <View style={[s.button,{backgroundColor:color+"18"}]}><Ionicons name={icon} size={23} color={color}/></View>
        <Text style={s.actionLabel}>{title}</Text>
      </Pressable>)}</View>
    {help && <HelpPanel/>}
    <View style={s.card}>
      <View style={s.row}><Text style={[s.title,s.grow]}>Road Safety Index</Text>
        <Pressable hitSlop={10} onPress={()=>setDetails(!details)}><Text style={s.link}>{details?"Close":"Breakdown"}</Text></Pressable>
      </View>
      <View style={s.row}>
        <Gauge score={score}/>
        <View style={[s.grow,{gap:6}]}>
          <Text style={[s.title,{color:score===null?COLORS.highlight:score<60?COLORS.red:COLORS.orange}]}>{score===null?"Unknown":score<60?"High concern":"Caution"}</Text>
          <Text style={s.body}>{score===null?road.message:alerts.length+" reports within 5 km"}</Text>
          {!!alerts.length && <Text style={s.body}>{alerts.filter(a=>a.meters<=1000).length} within 1 km</Text>}
        </View>
      </View>
      {details && <View style={s.rule}>
        <Text style={s.body}>Each hazard subtracts points from 100 based on its type and distance. The total is rounded and capped at 100. Without reports the risk is unknown.</Text>
        {alerts.map(a=><View style={s.row} key={a.id}><Text style={[s.body,s.grow]}>{a.title} · {distance(a.meters)}</Text><Text style={[s.strong,{color:COLORS.orange}]}>−{a.impact?.toFixed(1)}</Text></View>)}
      </View>}
    </View>
    <View style={s.card}>
      <View style={s.row}><Text style={[s.title,s.grow]}>Peer radar</Text>
        <Text style={[s.status,{color:road.broadcast && data?COLORS.green:COLORS.orange}]}>{!road.broadcast?"Sharing off":data?"● Sharing on":"Sharing unconfirmed"}</Text>
        <Pressable hitSlop={10} accessibilityLabel="About peer sharing" onPress={()=>setInfo(!info)}><Ionicons name="information-circle-outline" size={23} color={COLORS.highlight}/></Pressable>
      </View>
      {info && <Text style={s.body}>While the app is open, the server shares approximate direction and distance with nearby users. Presence expires 30 seconds after the last update. Dots in the same area may overlap.</Text>}
      <View style={[s.row,{flexWrap:"wrap"}]}>
        <Radar running={!!data&&focused} peers={data?.peers??[]}/>
        <View style={[s.grow,{minWidth:95,gap:5}]}>
          <Text style={s.number}>{data?.peers.length??"—"}</Text><Text style={s.strong}>Within 5 km</Text>
          <Text style={s.body}>Tap a direction to filter. Tap the centre to reset.</Text>
        </View>
      </View>
    </View>
    <View style={s.card}>
      <View style={s.row}><Text style={[s.title,s.grow]}>Nearby hazards</Text><Text style={s.link}>{data?alerts.length:"—"} · 5 km</Text></View>
      {!alerts.length && <Text style={s.body}>{road.message}</Text>}
      {alerts.slice(0,all?undefined:3).map(a=><View style={[s.rule,s.row]} key={a.id}>
        <Ionicons name="navigate" color={COLORS.highlight} size={21} style={{transform:[{rotate:(a.bearing-45)+"deg"}]}}/>
        <View style={s.grow}><Text style={s.strong}>{a.title}</Text><Text style={s.body}>{distance(a.meters)} · {direction(a.bearing)} · {a.status}</Text></View>
        <Text style={[s.strong,{color:a.severity==="Critical"?COLORS.red:a.severity==="Low"?COLORS.green:a.severity?COLORS.orange:COLORS.textSecondary}]}>{a.severity??"Unrated"}</Text>
      </View>)}
      {alerts.length>3 && <Pressable onPress={()=>setAll(!all)}><Text style={s.link}>{all?"Show less":"View all hazards"}</Text></Pressable>}
    </View>
    <SafetyAlertCard/>
    <Devices/>
  </>;
}

const useStyles=themedStyles(COLORS => StyleSheet.create({
  row:{flexDirection:"row",alignItems:"center",gap:10},grow:{flex:1,minWidth:0},
  card:{backgroundColor:COLORS.surface,borderWidth:1,borderColor:COLORS.border,borderRadius:22,padding:16,gap:13},
  rule:{borderTopColor:COLORS.border,borderTopWidth:1,paddingVertical:10,gap:8},
  brand:{fontSize:11,letterSpacing:2.1,color:COLORS.highlight,fontWeight:"800"},
  greeting:{fontSize:23,fontWeight:"700",color:COLORS.text,marginVertical:5},
  status:{fontSize:12,fontWeight:"600"},title:{fontSize:17,color:COLORS.text,fontWeight:"700"},
  strong:{fontSize:15,color:COLORS.text,fontWeight:"600"},body:{fontSize:14,lineHeight:21,color:COLORS.textSecondary},
  number:{color:COLORS.green,fontSize:35,fontWeight:"700"},link:{color:COLORS.highlight,fontSize:14,fontWeight:"600"},
  emergency:{padding:14,backgroundColor:COLORS.surface,borderRadius:15},
  button:{width:44,height:44,borderRadius:22,alignItems:"center",justifyContent:"center",backgroundColor:COLORS.surface},
  action:{flex:1,alignSelf:"stretch",alignItems:"center",paddingVertical:12,gap:8,backgroundColor:COLORS.surface,borderRadius:18},
  actionLabel:{color:COLORS.text,fontWeight:"600",fontSize:13,textAlign:"center"},
}));

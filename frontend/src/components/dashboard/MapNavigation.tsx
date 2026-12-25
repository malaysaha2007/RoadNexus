import { themedStyles, useColors } from "@/services/appTheme";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import ArrowUp from "lucide-react-native/icons/arrow-up";
import CornerUpLeft from "lucide-react-native/icons/corner-up-left";
import CornerUpRight from "lucide-react-native/icons/corner-up-right";
import Flag from "lucide-react-native/icons/flag";
import LocateFixed from "lucide-react-native/icons/locate-fixed";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import RoadAssistant from "./RoadAssistant";
import RouteIcon from "lucide-react-native/icons/route";
import Search from "lucide-react-native/icons/search";
import TriangleAlert from "lucide-react-native/icons/triangle-alert";
import Volume2 from "lucide-react-native/icons/volume-2";
import VolumeX from "lucide-react-native/icons/volume-x";
import X from "lucide-react-native/icons/x";
import RotateCw from "lucide-react-native/icons/rotate-cw";
import Undo2 from "lucide-react-native/icons/undo-2";
import { distance } from "@/services/road";
import { duration, type Point, type Trip } from "@/services/navigation";
import { useNavigationGuide } from "@/services/useNavigationGuide";
import StreetMap from "./StreetMap";
import RoutePlanner from "./RoutePlanner";


type Panel = "radar" | "plan" | "steps" | "alerts";
type Target = Point & {zoom:number; id:number};

function Button({label,press,children,active=false}:{label:string; press:()=>void; children:ReactNode; active?:boolean}) {
  const COLORS = useColors();
  const s = useStyles();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={press}
    style={({pressed})=>[s.icon,active && {backgroundColor:COLORS.cyan},pressed && {opacity:.7}]}>{children}</Pressable>;
}

function Direction({step,size=32,color}:{step:Trip["turns"][number];size?:number;color?:string}) {
  const colors = useColors();
  const Icon = step.kind==="arrive" ? Flag : step.modifier==="uturn" ? Undo2 :
    step.kind.includes("roundabout") || step.kind.includes("rotary") ? RotateCw :
    step.modifier.includes("left") ? CornerUpLeft : step.modifier.includes("right") ? CornerUpRight : ArrowUp;
  return <Icon color={color ?? colors.cyan} size={size}/>;
}

export default function MapNavigation({focused}:{focused:boolean}) {
  const COLORS = useColors();
  const s = useStyles();
  const nav = useNavigationGuide(focused);
  const {point,trip,guide,alerts,voice,tracking,started,destination}=nav;
  const {options, cancel}=nav;
  const alternatives=useMemo(()=>started ? undefined :
    options.filter(option=>option!==trip).map(option=>option.path),[options,trip,started]);
  const [panel,setPanel]=useState<Panel>();
  const [selected,select]=useState<string>();
  const [target,focus]=useState<Target>();
  const [now,setNow]=useState(()=>Date.now());
  useEffect(()=>{
    if (!trip || !focused) return;
    const timer=setInterval(()=>setNow(Date.now()),10000);
    return ()=>clearInterval(timer);
  },[trip,focused]);
  const item = alerts.find(a=>a.id===selected);
  function open(next:Panel) {
    setPanel(next);
  }
  function close() {
    cancel();
    setPanel(undefined);
  }
  function exitDrive() {
    nav.end();
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }
  useEffect(() => {
    if (!focused || !panel) return;
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      cancel();
      setPanel(undefined);
      return true;
    });
    return () => listener.remove();
  }, [focused, panel, cancel]);
  function center(p:Point,zoom:number) {
    focus({latitude:p.latitude,longitude:p.longitude,zoom,id:Date.now()});
    select(undefined); setPanel(undefined);
  }
  function reset() {setNow(Date.now);focus(undefined);select(undefined);setPanel(undefined);}
  const map=point && focused && <StreetMap
    latitude={point.latitude} longitude={point.longitude} path={trip?.path} alternatives={alternatives} alerts={alerts}
    tracking={tracking} target={target} onPin={select}/>;
  const volume=<Button label={voice ? "Mute voice guidance" : "Enable voice guidance"} active={voice}
    press={()=>nav.setVoice(!voice)}>{voice ? <Volume2 color={COLORS.onAccent}/> : <VolumeX color={COLORS.text}/>}</Button>;
  const alertText=nav.status || alerts.length+" "+(alerts.length===1 ? "hazard" : "hazards")+
    (trip ? tracking ? " ahead" : " along route" : " within 5 km");
  const reports=<Pressable style={s.reports} onPress={()=>open("alerts")}>
    <TriangleAlert color={COLORS.orange} size={18}/><Text style={[s.note,{flexShrink:1,color:COLORS.orange}]}>{alertText}</Text>
  </Pressable>;
  const heading=guide && trip ? <View style={[s.row,{flexGrow:1,flexShrink:1}]}>
    {tracking ? guide.arrived ? <Flag color={COLORS.cyan} size={38}/> : <Direction step={guide.next} size={42}/> : <RouteIcon size={28} color={COLORS.cyan}/>}
    <View style={s.grow}>
      <Text style={s.primary}>{tracking ? guide.arrived ? "You’ve arrived" : "In "+distance(guide.distance)
        : started ? nav.weak ? "Waiting for accurate GPS" : "Off route" : "Route preview"}</Text>
      <Text style={s.text} numberOfLines={tracking ? 3 : 2}>{tracking && !guide.arrived ? guide.next.text :
        (nav.origin?.name.split(",")[0] || "Your location")+" → "+destination?.name.split(",")[0]}</Text>
    </View>
  </View> : <Pressable style={[s.row,s.grow,{minHeight:46}]} onPress={()=>open("plan")}>
    <Search color={COLORS.cyan} size={21}/><Text style={s.bold}>Where to?</Text>
  </Pressable>;
  const detail=item && <View style={s.detail}>
    <View style={s.grow}>
      <Text style={s.bold}>{item.title} · {distance(item.meters)}{trip ? tracking ? " ahead" : " from start" : " away"}</Text>
      <Text style={s.note}>{item.severity??"Unrated"} · {item.status} · {item.mine ? "Your report" : "Community"} · {new Date(item.created).toLocaleString()}</Text>
      {!!item.ai_label && <Text style={s.note}>Camera AI · {item.ai_label} {item.ai_confidence!=null ? Math.round(item.ai_confidence*100)+"%" : ""}</Text>}
    </View>
    <Button label="Dismiss report" press={()=>select(undefined)}><X color={COLORS.text} size={18}/></Button>
  </View>;
  const summary=trip && guide && <View style={s.row}>
    <View style={s.grow}>
      <Text style={s.bold}>{duration(guide.seconds)} · {distance(guide.remaining)}</Text>
      <Text style={s.note}>Est. arrival {new Date(now+guide.seconds*1000).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</Text>
    </View>
    <Pressable onPress={()=>open("steps")} style={s.link}><Text style={s.action}>Route info</Text></Pressable>
  </View>;
  return (
      <SafeAreaView edges={["bottom","left","right"]} style={s.screen}>
        <View style={s.header}>
          {!trip ? <View style={s.grow}><Text style={s.primary}>Drive Mode</Text>
            <Text style={s.note}>{voice?"Voice on":"Voice muted"}</Text></View> : heading}
          {volume}
          <Pressable accessibilityRole="button" accessibilityLabel="Exit Drive Mode" onPress={exitDrive} style={s.exit}>
            <X color={COLORS.text} size={18}/><Text style={s.bold}>Exit</Text>
          </Pressable>
        </View>
        <View style={s.grow}>
          {map || <Text style={s.note}>Finding your location…</Text>}
          <Pressable accessibilityRole="button" accessibilityLabel="Open radar and road safety" style={s.radar} onPress={()=>open("radar")}>
            <Ionicons name="radio-outline" size={22} color={COLORS.cyan}/>
            <Text style={s.bold}>Radar</Text>
          </Pressable>
          <View style={s.locate}>
            <Button label="Recenter on my location" press={()=>point && center(point,16)}><LocateFixed color={COLORS.text}/></Button>
          </View>
        </View>
        <View style={s.footer}>
          {!trip ? <>
            {detail || <Pressable accessibilityRole="button" onPress={()=>open("alerts")} style={s.reports}>
              <TriangleAlert color={COLORS.orange} size={22}/>
              <View style={s.grow}>
                <Text style={s.bold} numberOfLines={2}>{alerts[0] ? alerts[0].title+" · "+distance(alerts[0].meters) : alertText}</Text>
                {!!alerts.length && <Text style={s.note}>{alertText}</Text>}
              </View>
              <Ionicons name="chevron-forward" color={COLORS.text} size={20}/>
            </Pressable>}
            {voice && nav.speechError && <Text style={s.note}>Voice playback unavailable</Text>}
            <Pressable accessibilityRole="button" style={[s.go,{flex:0,flexDirection:"row",gap:8}]} onPress={()=>open("plan")}>
              <Search color={COLORS.onAccent} size={20}/><Text style={s.dark}>Where to?</Text>
            </Pressable>
          </> : <>
          {detail || (trip && !started ? <>
            <View style={s.row}>
              <Text style={[s.bold,s.grow]}>{options.length===1 ? "One driving route" : options.length+" driving routes"}</Text>
              <Pressable style={s.link} onPress={()=>open("steps")}><Text style={s.action}>View turns</Text></Pressable>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flexGrow:0}}
              contentContainerStyle={{gap:10,flexGrow:1}}>
              {options.map((option,i)=>{
                const chosen=trip===option;
                const delay=Math.round((option.seconds-options[0].seconds)/60);
                return <Pressable key={option.key} accessibilityRole="button" accessibilityState={{selected:chosen}}
                  onPress={()=>{nav.choose(option);reset();}}
                  style={[s.option,chosen && s.chosen]}>
                  <View style={[s.row,{gap:6}]}>
                    <View style={[s.dot,chosen && {backgroundColor:COLORS.cyan}]}/>
                    <Text style={[s.tag,chosen && {color:COLORS.cyan}]}>{options.length===1 ? "DRIVING" :
                      i===0 ? "FASTEST" : delay ? "+"+delay+" MIN" : "ALTERNATIVE"}</Text>
                  </View>
                  <Text style={s.bold}>{duration(option.seconds)}</Text>
                  <Text style={s.note}>{distance(Math.round(option.meters))} · {new Date(now+option.seconds*1000).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</Text>
                  <Text numberOfLines={1} style={s.road}>{option.summary ? "via "+option.summary : "Route "+(i+1)}</Text>
                </Pressable>;
              })}
            </ScrollView>
          </> : summary)}
          {voice && nav.speechError && <Text style={s.note}>Voice playback unavailable</Text>}
          {trip && !started && !nav.onRoute && !nav.weak && <Text style={s.note}>Voice directions begin when you reach the selected route.</Text>}
          {started && !tracking && !nav.weak && <Text style={s.note}>Guidance paused. Rejoin the route or route from here.</Text>}
          {!panel && !!nav.error && <Text style={s.note}>{nav.error}</Text>}
          <View style={s.row}>
            <View style={s.grow}>{reports}</View>
            {trip && <Pressable onPress={()=>open("plan")} style={s.link}><Text style={s.action}>Edit trip</Text></Pressable>}
          </View>
          {trip && <View style={s.row}>
            <Pressable accessibilityRole="button" onPress={()=>{nav.end();reset();}} style={s.end}><X size={19} color={COLORS.text}/><Text style={s.bold}>{started ? "End" : "Clear"}</Text></Pressable>
            {tracking ? <Pressable style={s.go} onPress={()=>open("steps")}><Text style={s.dark}>All turns</Text></Pressable> :
              <Pressable style={s.go} disabled={nav.busy} onPress={async()=>{
                if (started && !nav.weak && point && destination) {
                  if (await nav.plan(point,destination,true)) reset();
                } else { nav.start(true); reset(); }
              }}><Text style={s.dark}>{nav.busy ? "Routing…" : started ? nav.weak ? "Waiting for GPS" : "Route from here" :
                "Start drive"}</Text></Pressable>}
          </View>}
          </>}
        </View>
        {panel && <KeyboardAvoidingView behavior={Platform.OS==="ios"?"padding":undefined} style={s.sheet}>
          <View style={s.row}>
            <Text style={[s.bold,s.grow]}>{panel==="radar" ? "Road safety" : panel==="plan" ? "Plan a drive" : panel==="steps" ? "Route info" : trip ? "Route hazards" : "Nearby hazards"}</Text>
            {volume}
            <Button press={close} label="Close panel"><X color={COLORS.text}/></Button>
          </View>
          <ScrollView key={panel} keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingBottom:36,gap:8}}>
            {panel==="radar" ? <RoadAssistant/> : panel==="plan" ? <RoutePlanner nav={nav} done={reset}/> : panel==="steps" && trip && guide ? <>
              <Text style={s.note}>{destination?.name}</Text>
              <Text style={s.bold}>{duration(guide.seconds)} · {distance(guide.remaining)}</Text>
              {trip.turns.map((step,i)=>{
                if (tracking && step.at < nav.progress) return null;
                const next=step===guide.next;
                const [latitude,longitude]=trip.path[step.index];
                return <Pressable key={i} style={[s.entry,next && s.active]} onPress={()=>center({latitude,longitude},17)}>
                  <Direction step={step} color={next ? COLORS.cyan : COLORS.text} size={24}/>
                  <View style={s.grow}>
                    <Text style={[s.bold,next && {color:COLORS.cyan}]}>{step.text}</Text>
                    <Text style={s.note}>{step.at<nav.progress ? "Passed" : i===0 ? "Starting point" :
                      distance(Math.round(step.at-nav.progress))+(tracking?" ahead":" from start")}</Text>
                  </View>
                </Pressable>;
              })}
            </> : <>
              <Text style={s.note}>{alertText}</Text>
              {trip && <Text style={s.note}>Reports within 60 m of the route may include adjacent roads.</Text>}
              {alerts.map((a,i)=><Pressable key={a.id} style={s.entry} onPress={()=>{center(a,17);select(a.id);}}>
                <Text style={s.number}>{i+1}</Text>
                <View style={s.grow}><Text style={s.bold}>{a.title}</Text>
                  <Text style={s.note}>{a.status} · {distance(a.meters)}{trip ? tracking ? " ahead" : " from start" : " away"}</Text></View>
              </Pressable>)}
            </>}
          </ScrollView>
        </KeyboardAvoidingView>}
      </SafeAreaView>
  );
}

const useStyles=themedStyles(COLORS => StyleSheet.create({
  option:{flexGrow:1,width:186,padding:12,gap:3,borderRadius:18,backgroundColor:COLORS.surface,borderWidth:1,borderColor:COLORS.border},
  chosen:{backgroundColor:COLORS.tint,borderColor:COLORS.cyan},
  dot:{width:9,height:9,borderRadius:5,backgroundColor:COLORS.textSecondary},
  tag:{fontSize:11,fontWeight:"800",letterSpacing:1,color:COLORS.textSecondary,marginBottom:2},
  road:{fontSize:13,color:COLORS.text,fontWeight:"600"},
  screen:{flex:1,backgroundColor:COLORS.background},
  grow:{flex:1,minWidth:0},
  row:{flexDirection:"row",alignItems:"center",gap:10},
  icon:{alignItems:"center",justifyContent:"center",backgroundColor:COLORS.surfaceLight,height:44,width:44,borderRadius:22},
  header:{flexDirection:"row",alignItems:"center",gap:8,padding:14},
  footer:{gap:6,paddingHorizontal:16,paddingVertical:10},
  primary:{fontWeight:"800",fontSize:23,color:COLORS.cyan},
  bold:{fontWeight:"700",fontSize:16,color:COLORS.text},
  note:{fontSize:14,lineHeight:20,color:COLORS.textSecondary},
  text:{fontSize:16,lineHeight:21,color:COLORS.text,marginTop:3},
  action:{fontSize:15,fontWeight:"700",color:COLORS.cyan},
  link:{minHeight:44,justifyContent:"center",paddingHorizontal:6},
  exit:{flexDirection:"row",alignItems:"center",gap:4,minHeight:44,paddingHorizontal:12,borderRadius:22,backgroundColor:COLORS.surfaceLight},
  radar:{position:"absolute",bottom:32,right:12,flexDirection:"row",alignItems:"center",gap:8,minHeight:46,paddingHorizontal:16,borderRadius:24,backgroundColor:COLORS.background},
  locate:{position:"absolute",bottom:32,left:12},
  detail:{flexDirection:"row",alignItems:"center",gap:10,paddingVertical:8},
  reports:{flexDirection:"row",alignItems:"center",minHeight:42,gap:8},
  end:{backgroundColor:COLORS.dangerSurface,borderRadius:16,gap:4,flexDirection:"row",alignItems:"center",paddingHorizontal:16,minHeight:49},
  go:{flex:1,alignItems:"center",justifyContent:"center",minHeight:49,borderRadius:16,backgroundColor:COLORS.cyan},
  dark:{color:COLORS.onAccent,fontSize:16,fontWeight:"800"},
  sheet:{position:"absolute",zIndex:5,left:0,right:0,bottom:0,top:"5%",backgroundColor:COLORS.background,padding:18,paddingTop:26,gap:16,borderTopLeftRadius:26,borderTopRightRadius:26},
  entry:{flexDirection:"row",alignItems:"center",gap:16,padding:14,borderBottomColor:COLORS.border,borderBottomWidth:1},
  active:{backgroundColor:COLORS.surfaceLight,borderRadius:16},
  number:{backgroundColor:COLORS.orange,padding:8,minWidth:34,textAlign:"center",borderRadius:18,color:COLORS.onAccent,fontWeight:"800"},
}));

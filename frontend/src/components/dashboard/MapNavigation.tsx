import { useEffect, useMemo, useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import ArrowUp from "lucide-react-native/icons/arrow-up";
import CornerUpLeft from "lucide-react-native/icons/corner-up-left";
import CornerUpRight from "lucide-react-native/icons/corner-up-right";
import Flag from "lucide-react-native/icons/flag";
import LocateFixed from "lucide-react-native/icons/locate-fixed";
import Maximize2 from "lucide-react-native/icons/maximize-2";
import Minimize2 from "lucide-react-native/icons/minimize-2";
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

const green = "#78ffa0", navy = "#080f32";
type Panel = "plan" | "steps" | "alerts";
type Target = Point & {zoom:number; id:number};

function Button({label,press,children,active=false}:{label:string; press:()=>void; children:ReactNode; active?:boolean}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={press}
    style={({pressed})=>[s.icon,active && {backgroundColor:green},pressed && {opacity:.7}]}>{children}</Pressable>;
}

function Direction({step,size=32,color=green}:{step:Trip["turns"][number];size?:number;color?:string}) {
  const Icon = step.kind==="arrive" ? Flag : step.modifier==="uturn" ? Undo2 :
    step.kind.includes("roundabout") || step.kind.includes("rotary") ? RotateCw :
    step.modifier.includes("left") ? CornerUpLeft : step.modifier.includes("right") ? CornerUpRight : ArrowUp;
  return <Icon color={color} size={size}/>;
}

export default function MapNavigation({focused,full,setFull,drive}:{
  focused:boolean;full:boolean;drive:boolean;setFull:(open:boolean)=>void;
}) {
  const nav = useNavigationGuide(focused);
  const {point,trip,guide,alerts,voice,tracking,started,destination}=nav;
  const {options}=nav;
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
  function open(next?:Panel) {
    setPanel(next); setFull(true);
  }
  function close() {
    nav.cancel();
    if (panel) setPanel(undefined);
    else setFull(false);
  }
  function center(p:Point,zoom:number) {
    focus({latitude:p.latitude,longitude:p.longitude,zoom,id:Date.now()});
    select(undefined); setPanel(undefined);
  }
  function reset() {setNow(Date.now);focus(undefined);select(undefined);setPanel(undefined);}
  const showFull=full && nav.active;
  const simple=drive && (!trip || tracking);
  const map=point && focused && <StreetMap
    latitude={point.latitude} longitude={point.longitude} path={trip?.path} alternatives={alternatives} alerts={alerts}
    tracking={tracking} target={target} onPin={select}/>;
  const volume=<Button label={voice ? "Mute voice guidance" : "Enable voice guidance"} active={voice}
    press={()=>nav.setVoice(!voice)}>{voice ? <Volume2 color={navy}/> : <VolumeX color="white"/>}</Button>;
  const alertText=nav.status || alerts.length+" "+(alerts.length===1 ? "hazard" : "hazards")+
    (trip ? tracking ? " ahead" : " along route" : " within 5 km");
  const reports=<Pressable style={s.reports} onPress={()=>open("alerts")}>
    <TriangleAlert color="#ffbc61" size={18}/><Text style={[s.note,{flexShrink:1,color:"#ffd29c"}]}>{alertText}</Text>
  </Pressable>;
  const heading=guide && trip ? <View style={[s.row,{flexGrow:1,flexShrink:1}]}>
    {tracking ? guide.arrived ? <Flag color={green} size={38}/> : <Direction step={guide.next} size={42}/> : <RouteIcon size={28} color={green}/>}
    <View style={s.grow}>
      <Text style={s.primary}>{tracking ? guide.arrived ? "You’ve arrived" : "In "+distance(guide.distance)
        : started ? nav.weak ? "Waiting for accurate GPS" : "Off route" : "Route preview"}</Text>
      <Text style={s.text} numberOfLines={tracking ? 3 : 2}>{tracking && !guide.arrived ? guide.next.text :
        (nav.origin?.name.split(",")[0] || "Your location")+" → "+destination?.name.split(",")[0]}</Text>
    </View>
  </View> : <Pressable style={[s.row,s.grow,{minHeight:46}]} onPress={()=>open("plan")}>
    <Search color={green} size={21}/><Text style={s.bold}>Where to?</Text>
  </Pressable>;
  const detail=item && <View style={s.detail}>
    <View style={s.grow}>
      <Text style={s.bold}>{item.title} · {distance(item.meters)}{trip ? tracking ? " ahead" : " from start" : " away"}</Text>
      <Text style={s.note}>{item.severity??"Unrated"} · {item.status} · {item.mine ? "Your report" : "Community"} · {new Date(item.created).toLocaleString()}</Text>
      {!!item.ai_label && <Text style={s.note}>Camera AI · {item.ai_label} {item.ai_confidence!=null ? Math.round(item.ai_confidence*100)+"%" : ""}</Text>}
    </View>
    <Button label="Dismiss report" press={()=>select(undefined)}><X color="white" size={18}/></Button>
  </View>;
  const summary=trip && guide && <View style={s.row}>
    <View style={s.grow}>
      <Text style={s.bold}>{duration(guide.seconds)} · {distance(guide.remaining)}</Text>
      <Text style={s.note}>Est. arrival {new Date(now+guide.seconds*1000).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</Text>
    </View>
    <Pressable onPress={()=>open("steps")} style={s.link}><Text style={s.action}>Route info</Text></Pressable>
  </View>;
  return <>
    <View style={s.card}>
      <View style={s.row}>
        <Text style={[s.bold,s.grow]}>Map navigation</Text>
        {volume}
        <Button label="Open full-screen map" press={()=>open()}><Maximize2 color="white" size={21}/></Button>
      </View>
      <View style={s.preview}>{!showFull && map}
        <View style={s.locate}><Button label="Recenter map" press={()=>point && center(point,16)}><LocateFixed color="white"/></Button></View>
      </View>
      {detail}
      <Pressable style={s.search} onPress={()=>open(trip ? undefined : "plan")}>
        {trip ? heading : <View style={s.row}><Search size={20} color={green}/><Text style={s.bold}>Where to?</Text></View>}
      </Pressable>
      {summary}
      {reports}
      {voice && nav.speechError && <Text style={s.note}>Voice playback unavailable</Text>}
    </View>
    {showFull && <Modal visible animationType="fade" onRequestClose={close}>
      <SafeAreaView style={s.screen}>
        <View style={s.header}>
          {simple && !trip ? <View style={s.grow}><Text style={s.primary}>Drive Mode</Text>
            <Text style={s.note}>{voice?"Voice on":"Voice muted"}</Text></View> : heading}
          {volume}
          <Button label="Minimize map" press={close}><Minimize2 color="white" size={20}/></Button>
        </View>
        <View style={s.grow}>
          {map}
          <View style={s.locate}>
            <Button label="Recenter on my location" press={()=>point && center(point,16)}><LocateFixed color="white"/></Button>
          </View>
        </View>
        <View style={s.footer}>
          {simple ? <>
            <Text style={s.primary}>{alerts[0] ? alerts[0].title+" · "+distance(alerts[0].meters) : nav.status || "No reported hazards"}</Text>
            <Text style={s.note}>{trip ? "On your route · "+distance(guide?.remaining??0)+" left" : "Within 5 km · Any direction"}{voice && nav.speechError?" · Voice unavailable":""}</Text>
            <Pressable style={[s.go,{flex:0}]} onPress={()=>trip ? close() : open("plan")}><Text style={s.dark}>{trip?"Return to dashboard":"Choose destination"}</Text></Pressable>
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
                    <View style={[s.dot,chosen && {backgroundColor:green}]}/>
                    <Text style={[s.tag,chosen && {color:green}]}>{options.length===1 ? "DRIVING" :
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
            <Pressable accessibilityRole="button" onPress={()=>{nav.end();reset();}} style={s.end}><X size={19} color="white"/><Text style={s.bold}>{started ? "End" : "Clear"}</Text></Pressable>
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
            <Text style={[s.bold,s.grow]}>{panel==="plan" ? "Plan a drive" : panel==="steps" ? "Route info" : trip ? "Route hazards" : "Nearby hazards"}</Text>
            {volume}
            <Button press={close} label="Close panel"><X color="white"/></Button>
          </View>
          <ScrollView key={panel} keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingBottom:36,gap:8}}>
            {panel==="plan" ? <RoutePlanner nav={nav} done={reset}/> : panel==="steps" && trip && guide ? <>
              <Text style={s.note}>{destination?.name}</Text>
              <Text style={s.bold}>{duration(guide.seconds)} · {distance(guide.remaining)}</Text>
              {trip.turns.map((step,i)=>{
                if (tracking && step.at < nav.progress) return null;
                const next=step===guide.next;
                const [latitude,longitude]=trip.path[step.index];
                return <Pressable key={i} style={[s.entry,next && s.active]} onPress={()=>center({latitude,longitude},17)}>
                  <Direction step={step} color={next ? green : "white"} size={24}/>
                  <View style={s.grow}>
                    <Text style={[s.bold,next && {color:green}]}>{step.text}</Text>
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
    </Modal>}
  </>;
}

const s=StyleSheet.create({
  option:{flexGrow:1,width:186,padding:12,gap:3,borderRadius:18,backgroundColor:"#111d40",borderWidth:1,borderColor:"#344367"},
  chosen:{backgroundColor:"#0d323b",borderColor:green},
  dot:{width:9,height:9,borderRadius:5,backgroundColor:"#889fc9"},
  tag:{fontSize:11,fontWeight:"800",letterSpacing:1,color:"#becbea",marginBottom:2},
  road:{fontSize:13,color:"#e3edff",fontWeight:"600"},
  screen:{flex:1,backgroundColor:navy},
  grow:{flex:1,minWidth:0},
  card:{backgroundColor:"#121e31",padding:16,paddingTop:8,paddingBottom:6,marginHorizontal:-16,gap:10},
  row:{flexDirection:"row",alignItems:"center",gap:10},
  icon:{alignItems:"center",justifyContent:"center",backgroundColor:"#1a2650",height:44,width:44,borderRadius:22},
  preview:{height:286,marginHorizontal:-16,overflow:"hidden",backgroundColor:"#101931"},
  header:{flexDirection:"row",alignItems:"center",gap:8,padding:14},
  footer:{gap:6,paddingHorizontal:16,paddingVertical:10},
  primary:{fontWeight:"800",fontSize:23,color:green},
  bold:{fontWeight:"700",fontSize:16,color:"white"},
  note:{fontSize:14,lineHeight:20,color:"#b7c6e1"},
  text:{fontSize:16,lineHeight:21,color:"white",marginTop:3},
  action:{fontSize:15,fontWeight:"700",color:green},
  link:{minHeight:44,justifyContent:"center",paddingHorizontal:6},
  search:{padding:15,borderRadius:16,backgroundColor:"#17254b"},
  locate:{position:"absolute",bottom:32,left:12},
  detail:{flexDirection:"row",alignItems:"center",gap:10,paddingVertical:8},
  reports:{flexDirection:"row",alignItems:"center",minHeight:42,gap:8},
  end:{backgroundColor:"#ad3052",borderRadius:16,gap:4,flexDirection:"row",alignItems:"center",paddingHorizontal:16,minHeight:49},
  go:{flex:1,alignItems:"center",justifyContent:"center",minHeight:49,borderRadius:16,backgroundColor:green},
  dark:{color:navy,fontSize:16,fontWeight:"800"},
  sheet:{position:"absolute",zIndex:5,left:0,right:0,bottom:0,top:"5%",backgroundColor:navy,padding:18,paddingTop:26,gap:16,borderTopLeftRadius:26,borderTopRightRadius:26},
  entry:{flexDirection:"row",alignItems:"center",gap:16,padding:14,borderBottomColor:"#202e52",borderBottomWidth:1},
  active:{backgroundColor:"#182952",borderRadius:16},
  number:{backgroundColor:"#ffad47",padding:8,minWidth:34,textAlign:"center",borderRadius:18,color:navy,fontWeight:"800"},
});

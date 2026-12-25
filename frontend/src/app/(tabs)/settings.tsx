import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Group, Label, Metrics, Row, usePalette } from "@/components/settings/ConsoleUI";
import { signOut, useAccount, useRecord } from "@/services/api";
import { useInbox } from "@/services/inbox";
import { usePreferences } from "@/services/preferences";
import { suggestedName, type StoredProfile } from "@/types/profile";

const sections = [
  ["safety","Safety & Emergency","SOS, contacts and protection","shield-checkmark-outline","#FF887F"],
  ["devices","Vehicle & Devices","Vehicle, Raspberry Pi and V2V","car-sport-outline","#67BDFF"],
  ["alerts","Alerts & Notifications","Hazards, sound and vibration","notifications-outline","#F2BE67"],
  ["voice","Navigation & Voice","Voice guidance and language","navigate-outline","#5BD6B7"],
  ["privacy","Privacy & Security","Location, sharing and app lock","lock-closed-outline","#BF9CFB"],
  ["experience","App Experience","Theme, text size and units","color-palette-outline","#F699C8"],
] as const;
function open(section:string) {
  router.push({pathname:"/preferences",params:{section}});
}

export default function SettingsScreen(){
  const p=usePalette();
  const account=useAccount();
  const {data:profile}=useRecord<StoredProfile|null>("/profile");
  const {data:devices,error}=useRecord<unknown[]>("/prototypes");
  const {ready,offline,checked}=useInbox();
  const {data,status,editable,change,retry}=usePreferences();
  const name=profile?.name || suggestedName(account??"") || "Member";
  const online=offline?"Offline":checked?"Online":"Checking";
  const quick=[
    ["Safety alerts",data.hazardAlerts?"Enabled":"Disabled","shield-checkmark-outline",()=>change("hazardAlerts",!data.hazardAlerts)],
    ["Voice assistant",data.voiceLanguage,"mic-outline",()=>open("voice")],
    ["Drive mode","Configure","speedometer-outline",()=>open("drive")],
    ["Appearance",data.appearance,"contrast-outline",()=>open("experience")],
  ] as const;
  return <ScrollView style={{flex:1,backgroundColor:p.bg}} contentContainerStyle={{width:"100%",maxWidth:680,alignSelf:"center",padding:18,paddingBottom:130,gap:20}}>
    <View style={{gap:4}}>
      <Text style={{color:p.accent,letterSpacing:3,fontWeight:"800",fontSize:11}}>ROADNEXUS</Text>
      <Text style={{color:p.text,fontSize:33,fontWeight:"800",letterSpacing:-1}}>Control Centre</Text>
      <Label small>Personalise your journey.</Label>
    </View>
    <View style={{backgroundColor:p.card,borderRadius:22,paddingHorizontal:16,borderWidth:1,borderColor:p.line}}>
      <Row title={name} detail="RoadNexus member · Manage account" onPress={()=>router.push("/profile")}
        icon={<View style={{backgroundColor:p.tint,borderRadius:24,width:48,height:48,alignItems:"center",justifyContent:"center"}}><Label bold color={p.accent}>{name.slice(0,1).toUpperCase()}</Label></View>}/>
      <Row title="My Vehicle" detail={profile?.vehicleNumber||"Add your vehicle"} icon={<Ionicons name="car-sport-outline" size={26} color={p.accent}/>} onPress={()=>open("devices")}/>
      <View style={{backgroundColor:p.tint,padding:14,borderRadius:16,marginVertical:14}}>
        <View style={{flexDirection:"row",justifyContent:"space-between",flexWrap:"wrap"}}>
          <Label bold>System readiness</Label><Label small bold color={offline?p.warn:p.accent}>● {online}</Label>
        </View>
        <Metrics items={[["Device",error?"Unknown":!devices?"Checking":devices.length?"Paired":"Not paired"],["GPS",ready?"Active":"Waiting"],["V2V","Offline"]]}/>
        <Pressable accessibilityRole="button" onPress={()=>open("devices")} style={{borderTopWidth:1,borderColor:p.line,paddingTop:12,minHeight:44}}>
          <Label small bold color={p.accent}>Manage connections & diagnostics  →</Label>
        </Pressable>
      </View>
    </View>
    <View style={{gap:10}}>
      <Text style={{color:p.muted,fontWeight:"700",letterSpacing:1.7,fontSize:10}}>QUICK CONTROLS</Text>
      <View style={{flexDirection:"row",flexWrap:"wrap",gap:10}}>
        {quick.map(([title,value,icon,action],i)=><Pressable key={title} accessibilityRole={i===0?"switch":"button"}
          accessibilityState={i===0?{checked:data.hazardAlerts}:undefined} disabled={i===0 && !editable} onPress={action}
          style={({pressed})=>({width:"47%",flexGrow:1,padding:14,borderRadius:18,gap:3,opacity:pressed?.65:1,backgroundColor:i===0&&data.hazardAlerts?p.tint:p.card,borderWidth:1,borderColor:i===0&&data.hazardAlerts?p.accent:p.line})}>
          <View style={{flexDirection:"row",justifyContent:"space-between",marginBottom:8}}>
            <Ionicons name={icon} size={23} color={p.accent}/><Ionicons name={i===0?(data.hazardAlerts?"checkmark-circle":"ellipse-outline"):"arrow-forward"} color={p.accent} size={18}/>
          </View>
          <Label bold>{title}</Label><Label small>{status==="loading"||status==="error"?"—":value}</Label>
        </Pressable>)}
      </View>
      {status==="error" && <Row title="Retry loading preferences" onPress={retry}/>}
    </View>
    <Group title="Preferences">{sections.map(([key,title,detail,icon,color])=>
      <Row key={key} title={title} detail={detail} onPress={()=>open(key)}
        icon={<View style={{backgroundColor:color+"22",padding:9,borderRadius:12}}><Ionicons name={icon} size={21} color={p.light?p.text:color}/></View>}/>)}</Group>
    <Group title="More">
      <Row title="Help & Support" onPress={()=>open("support")}/>
      <Row title="About RoadNexus" onPress={()=>open("about")}/>
      <Row danger title="Sign out" detail={account??""} onPress={signOut}/>
    </Group>
    <View style={{alignItems:"center",gap:4}}>
      <Label bold>RoadNexus</Label><Label small>Connecting vehicles. Protecting lives.</Label>
      <Label small color={p.accent}>{status==="ready"?"Preferences synced to your account":status==="error"?"Sync unavailable":status==="saving"?"Saving…":"Loading…"}</Label>
    </View>
  </ScrollView>;
}

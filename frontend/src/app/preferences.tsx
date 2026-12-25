import { useState } from "react";
import { Linking, Platform, ScrollView, Text, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as Speech from "expo-speech";
import { Ionicons } from "@expo/vector-icons";
import { Choice, Group, Label, Row, Toggle, usePalette } from "@/components/settings/ConsoleUI";
import PrototypeSettings from "@/components/settings/PrototypeSettings";
import SystemReadinessCard from "@/components/home/SystemReadinessCard";
import { LockSettings } from "@/components/auth/AppLock";
import { usePreferences } from "@/services/preferences";
import { useInbox } from "@/services/inbox";
import { hazardPhrase, speechOptions } from "@/services/voice";
import { formatRange } from "@/services/range";

const titles:Record<string,string>={
  safety:"Safety & Emergency",devices:"Vehicle & Devices",alerts:"Alerts & Notifications",
  voice:"Navigation & Voice",privacy:"Privacy & Security",experience:"App Experience",
  drive:"Drive mode",support:"Help & Support",about:"About RoadNexus",
};

function VoiceTest(){
  const {data:{voiceLanguage,voiceSpeed}}=usePreferences();
  const [error,setError]=useState(false);
  const sample=hazardPhrase(voiceLanguage,"Pothole",200);
  async function play(){
    setError(false);
    try {
      await Speech.stop();
      Speech.speak(sample,{...speechOptions(voiceLanguage,voiceSpeed),onError:()=>setError(true)});
    } catch { setError(true); }
  }
  return <Row title="▷  Play test alert" detail={error?"Playback failed. Check your device voices.":sample} onPress={play}/>;
}

function Coverage(){
  const {data}=usePreferences();
  const p=usePalette();
  return <View style={{alignItems:"center",paddingVertical:16,gap:6}}>
    <View accessible={false} style={{width:150,height:150,alignItems:"center",justifyContent:"center"}}>
      {[148,102,54].map((size,i)=>{
        const active=data.hazardDistance>=[5000,2500,500][i];
        return <View key={size} style={{position:"absolute",width:size,height:size,borderRadius:size/2,
          borderWidth:1,borderColor:active?p.accent:p.line,backgroundColor:active?p.accent+"18":"transparent"}}/>;
      })}
      <Ionicons name="navigate" color={p.accent} size={25}/>
    </View>
    <Text style={{color:p.accent,fontWeight:"800",fontSize:26}}>{formatRange(data.hazardDistance,data.units)}</Text>
    <Label small>{data.hazardAlerts?"Illustrative coverage · Home and inbox":"Hazard alerts are off"}</Label>
  </View>;
}

export default function PreferencesScreen(){
  const {section}=useLocalSearchParams<{section:string}>();
  const p=usePalette();
  const {data,status,retry,change}=usePreferences();
  const {ready,accuracy,refresh}=useInbox();
  const [draft,setDraft]=useState<string>();
  const profile=()=>router.push("/profile");
  const message=draft??data.sosMessage;
  return <ScrollView keyboardShouldPersistTaps="handled" style={{flex:1,backgroundColor:p.bg}}
    contentContainerStyle={{width:"100%",maxWidth:680,alignSelf:"center",padding:18,paddingBottom:80,gap:20}}>
    <Text accessibilityRole="button" onPress={()=>router.canGoBack()?router.back():router.replace("/settings")}
      style={{color:p.accent,fontWeight:"700",paddingVertical:12}}>‹  Control Centre</Text>
    <Text style={{color:p.text,fontSize:28,fontWeight:"800"}}>{titles[section]}</Text>
    {status==="error"?<Row title="Preferences unavailable" detail="Tap to reconnect" onPress={retry}/>:
      status==="loading"?<Label>Loading preferences…</Label>:<>
    {section==="safety" && <>
      <Group title="Trusted contacts">
        <Row title="Emergency contacts" detail="Edit phone numbers and email addresses" onPress={profile}/>
        <Toggle title="Include precise location" field="sosLocation" detail="Default for new Help shares. Review each message before sending."/>
      </Group>
      <Group title="Emergency message">
        <TextInput accessibilityLabel="Emergency message" multiline maxLength={500} value={message} onChangeText={setDraft}
          style={{color:p.text,minHeight:110,textAlignVertical:"top",paddingVertical:16,fontSize:16}}/>
        {message.trim() && message.trim()!==data.sosMessage?
          <Row title="Save message" onPress={async()=>{if(await change("sosMessage",message.trim())) setDraft(current=>current===message?undefined:current);}}/>:
          <Label small>{!message.trim()?"Enter a message":status==="saving"?"Saving…":"Saved message"}</Label>}
      </Group>
      <Group title="Safety check">
        <Row title={ready?"Location available":"Waiting for GPS"} detail={accuracy!=null?"Accuracy ±"+Math.round(accuracy)+" m":"Check location permissions"}/>
        <VoiceTest/>
      </Group>
      <Label small>This test plays audio only. It won’t contact anyone.</Label>
    </>}
    {section==="devices" && <>
      <Group title="My vehicle"><Row title="Vehicle profile" detail="Registration, type, model and colour" onPress={profile}/></Group>
      <SystemReadinessCard/>
      <Group title="Diagnostics">
        <Row title="Refresh alert connection" detail={ready?"GPS ready":"Waiting for location"} onPress={refresh}/>
        <Row title="Camera push-button" detail="Configure the button on your Raspberry Pi. Camera submissions arrive as drafts."/>
      </Group>
      <PrototypeSettings/>
    </>}
    {section==="alerts" && <>
      <Group title="Road safety">
        <Toggle title="Road hazard alerts" field="hazardAlerts" detail="Receive nearby reports while RoadNexus is open."/>
        <Coverage/>
        <Choice title="Hazard alert radius" field="hazardDistance" options={[500,2500,5000]}/>
        <Toggle title="Nearby vehicle alerts" field="nearbyVehicleAlerts" detail="Show nearby vehicles on the drive radar."/>
      </Group>
      <Group title="Inbox">
        <Toggle title="Activity updates" field="activityUpdates" detail="Reports and drafts"/>
        <Toggle title="Emergency updates" field="emergencyUpdates" detail="Private help records"/>
      </Group>
      <Group title="Drive alerts">
        <Toggle title="Sound alerts" field="soundAlerts" detail="Allow spoken hazard warnings when voice is on."/>
        <Toggle title="Vibration" field="vibrationAlerts" detail="Vibrate for new hazards on supported phones."/>
      </Group>
    </>}
    {(section==="drive"||section==="voice") && <>
      <Group title="On the road">
        <Toggle title="Voice guidance" field="voiceNavigation" detail="Start with audio on. You can mute it during a trip."/>
        <Toggle title="Speak hazard reports" field="voiceHazards" detail={data.soundAlerts&&data.hazardAlerts?"With voice on, announce nearby hazards.":"Enable sound and road hazards in Alerts & Notifications."}/>
        {section==="drive"&&<Toggle title="Peer radar visibility" field="peerVisible"/>}
      </Group>
      {section==="voice"?<>
        <Group title="Voice & guidance">
          <Choice title="Hazard language" field="voiceLanguage" options={["English","Hindi","Bengali"]}/>
          <Choice title="Voice speed" field="voiceSpeed" options={["Slow","Normal","Fast"]}/>
          <VoiceTest/>
        </Group>
        <Label small>Playback depends on installed voices. Turn directions are in English.</Label>
      </>:<Group title="Trip"><Row title="Open Drive Mode" detail="Plan a route and compare alternatives" onPress={()=>router.push("/drive")}/></Group>}
    </>}
    {section==="privacy" && <>
      <Group title="Sharing">
        <Toggle title="Anonymous hazard sharing" field="anonymousSharing" detail="Share report types and approximate distances with nearby drivers."/>
        <Toggle title="Peer radar visibility" field="peerVisible" detail="Let nearby drivers see your approximate distance and direction in Drive Mode."/>
        <Row title="Location permissions" detail={Platform.OS==="web"?"Manage location in your browser’s site settings.":"Open your phone’s app settings"} onPress={Platform.OS==="web"?undefined:()=>void Linking.openSettings()}/>
      </Group>
      <LockSettings/>
      <Group title="Account"><Row title="Manage account data" detail="RoadNexus uses password-free sign-in." onPress={profile}/></Group>
    </>}
    {section==="experience"&&<Group title="Display">
      <Choice title="App appearance" field="appearance" options={["Dark","Light","System"]}/>
      <Label small>System uses the original RoadNexus navy theme across the app.</Label>
      <Choice title="Settings text size" field="textSize" options={["Standard","Large"]}/>
      <Choice title="Home alert distances" field="units" options={["Metric","Imperial"]}/>
      <Row title="App language" detail="English · Change spoken alerts in Navigation & Voice."/>
    </Group>}
    {section==="support"&&<Group title="Troubleshooting">
      <Row title="Missing reports?" detail="Check GPS, alert radius and your internet connection." onPress={()=>router.push("/preferences?section=alerts")}/>
      <Row title="Camera not connected?" detail="Review paired cameras and generate a private token." onPress={()=>router.push("/preferences?section=devices")}/>
      <Row title="Request roadside help" onPress={()=>router.push("/help")}/>
    </Group>}
    {section==="about"&&<Group title="RoadNexus"><Row title="Connecting vehicles. Protecting lives." detail="RoadNexus brings community hazard reports, route guidance and private help requests together. Reports can be incomplete or out of date."/></Group>}
    </>}
  </ScrollView>;
}

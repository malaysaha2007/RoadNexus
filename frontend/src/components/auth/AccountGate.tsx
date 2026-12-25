import { useColors } from "@/services/appTheme";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Camera } from "expo-camera";
import * as Picker from "expo-image-picker";
import { allowLocation } from "@/services/position";
import { AccountRedirect, api, sendCode, signIn } from "../../services/api";
import { initialProfile, type Profile, suggestedName, validEmail, validateStep } from "../../types/profile";
import ProfileFields, { EmailField } from "./ProfileFields";
import RoadHeader from "./RoadHeader";
import { Field, LinkButton, useFormStyles } from "./FormUI";

const sections = [
  ["Your details", "Check the name suggested from your email and edit it if needed."],
  ["Emergency contacts", "Add a phone and email for your first contact. For each extra contact, either one is enough. Ask permission before adding someone."],
  ["Your vehicle", "Use the details on your registration certificate."],
  ["Your addresses", "Add your permanent address and where you live now."],
];

type Mode = "signin" | "signup";
type Props = { initial?: Profile; onSaved?: (profile: Profile) => void; onCancel?: () => void };

export default function AccountGate({initial, onSaved, onCancel}:Props) {
  const COLORS = useColors();
  const s = useFormStyles();
  const editing = !!onSaved;
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [mode, setMode] = useState<Mode>(editing ? "signup" : "signin");
  const [profile, setProfile] = useState(() => initial ?? initialProfile());
  const [same, setSame] = useState(!!initial && initial.permanentAddress === initial.temporaryAddress);
  const [step, setStep] = useState(0);
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [remaining, setRemaining] = useState(0);
  const signup = mode === "signup";
  const email = profile.email;
  const complete = same ? {...profile,temporaryAddress:profile.permanentAddress} : profile;

  useEffect(() => {
    if (!remaining) return;
    const timer = setTimeout(() => setRemaining(n => Math.max(0, n - 1)), 1000);
    return () => clearTimeout(timer);
  }, [remaining]);

  function top() { scroll.current?.scrollTo({y:0,animated:false}); }
  function switchMode(next: Mode, message = "") {
    setMode(next);
    setStep(0);
    setNotice(message);
    setError("");
    setCode("");
    setSent(false);
    top();
  }
  function update(patch:Partial<Profile>) {
    setProfile(previous=>({...previous,...patch}));
    setError("");
    setNotice("");
  }

  async function run(action:()=>Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try { await action(); }
    catch (err) {
      if (err instanceof AccountRedirect) switchMode(err.mode,err.message);
      else {
        setError(err instanceof Error ? err.message : "Check your connection and try again.");
        setCode("");
      }
    } finally { setBusy(false); }
  }

  async function requestCode() {
    if (editing) await api("/profile/send-code", "POST", complete);
    else await sendCode(email,mode);
    setCode("");
    setSent(true);
    setRemaining(60);
    top();
  }

  async function submit() {
    if (sent) {
      if (code.length !== 6) throw new Error("Enter all six digits from your email.");
      if (onSaved) {
        const updated = await api<Profile>("/profile", "PUT", { profile: complete, code });
        onSaved(updated);
      } else await signIn(email, code, signup ? complete : undefined);
      return;
    }
    if (signup) {
      const issue = validateStep(complete,step);
      if (issue) throw new Error(issue);
      if (step === 0 && !editing) {
        if (!await allowLocation()) {
          throw new Error("Turn on location and allow access in device or browser settings, then try again.");
        }
        // Only location is required. Manual reporting works without camera or gallery access.
        await Camera.requestCameraPermissionsAsync().catch(() => undefined);
        if (Platform.OS !== "web") {
          await Picker.requestMediaLibraryPermissionsAsync().catch(() => undefined);
        }
      }
      if (step < 3) {
        setStep(step+1);
        top();
        return;
      }
    }
    if (!validEmail(email)) throw new Error("Enter a valid email address.");
    await requestCode();
  }

  const action = sent ? (editing ? "Verify and save" : signup ? "Verify and create account" : "Verify and sign in")
    : signup && step < 3 ? "Continue" : editing ? "Confirm changes" : "Send OTP";

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS==="ios"?"padding":undefined}>
      <ScrollView ref={scroll} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={s.card}>
          <RoadHeader compact={signup || sent}/>
          <View style={s.body} pointerEvents={busy?"none":"auto"}>
            {!sent && !editing && <View style={s.tabs}>
              {(["signin","signup"] as const).map(tab=>
                <Pressable key={tab} accessibilityRole="tab" accessibilityState={{selected:tab===mode}}
                  onPress={()=>{if (mode!==tab) switchMode(tab);}}
                  style={[s.tab,mode===tab && {backgroundColor:COLORS.surfaceLight}]}>
                  <Text style={[s.label, {color:mode===tab?COLORS.text:COLORS.textSecondary}]}>{tab==="signin"?"Sign in":"Create account"}</Text>
                </Pressable>)}
            </View>}
            {!!notice && <Text accessibilityRole="alert" style={s.alert}>{notice}</Text>}
            {signup && !sent && <>
              <View style={[s.row,{justifyContent:"space-between"}]}>
                <Text style={s.hint}>{editing?"EDIT PROFILE":"CREATE ACCOUNT"}</Text>
                <Text style={s.copy}>{step+1} / 4</Text>
              </View>
              <View style={s.row}>{sections.map(([name],i)=>
                <View key={name} style={{height:4,borderRadius:3,flex:1,backgroundColor:i<=step?COLORS.cyan:COLORS.surfaceLight}}/>)}</View>
            </>}
            <View style={{gap:6}}>
              <Text style={s.title}>{sent?"Check your inbox":signup?sections[step][0]:"Welcome back"}</Text>
              <Text style={s.copy}>{sent?"Enter the 6-digit code sent to "+email+". It expires in 5 minutes."
                :editing && step === 0 ? "Your sign-in email is fixed. You can update the other details."
                :signup?sections[step][1]:"Sign in with a one-time code sent to your email."}</Text>
            </View>
            {sent ? <Field label="Verification code" icon="key-outline" keyboardType="number-pad" autoComplete="one-time-code"
              value={code} style={{letterSpacing:6,fontSize:21}} maxLength={6} placeholder="000000"
              onChangeText={v=>setCode(v.replace(/\D/g,""))} onSubmitEditing={()=>run(submit)}/>
              :signup ? <ProfileFields profile={profile} step={step} editing={editing} same={same} run={run}
                toggleSame={()=>setSame(!same)} update={update}/>
              : <EmailField value={email} change={value=>update({email:value,name:suggestedName(value)})}/>}
            {signup && !editing && !sent && step===0 && <View style={{gap:5,padding:14,borderRadius:14,backgroundColor:COLORS.surfaceLight}}>
              <Text style={s.label}>App permissions</Text>
              <Text style={s.copy}>Location is required. While the app is open, RoadNexus sends your location to the server for hazard alerts. Peer radar automatically shares your approximate direction and distance with nearby users.</Text>
              <Text style={s.copy}>Camera for scanning and photo access for attachments are optional. Notifications appear in the app.</Text>
              {!!error && Platform.OS!=="web" && <LinkButton title="Open app settings" onPress={()=>run(()=>Linking.openSettings())}/>}
            </View>}
            {!!error && <Text accessibilityRole="alert" style={s.alert}>{error}</Text>}
            {editing && step === 3 && !sent && <Text style={s.copy}>
              We’ll email a verification code to {email}. Your changes will only be saved after verification.
            </Text>}
            <View style={s.row}>
              {signup && !sent && step>0 && <Pressable accessibilityRole="button" accessibilityLabel="Previous step" onPress={()=>{
                setStep(step-1); setError(""); top();
              }} style={s.chip}><Ionicons name="arrow-back" size={22} color={COLORS.text}/></Pressable>}
              <Pressable accessibilityRole="button" disabled={busy} onPress={()=>run(submit)}
                style={({pressed})=>[s.action,{flex:1,opacity:pressed?0.8:1}]}>
                {busy ? <ActivityIndicator color={COLORS.onAccent}/> : <>
                  <Text style={s.actionText}>{action}</Text>
                  <Ionicons name="arrow-forward" size={19} color={COLORS.onAccent}/>
                </>}
              </Pressable>
            </View>
            {sent && <View>
              <LinkButton disabled={remaining>0} onPress={()=>run(requestCode)}
                title={remaining?"Resend in "+remaining+"s":"Resend OTP"}/>
              <LinkButton title={signup?"Edit details":"Change email"} onPress={()=>switchMode(mode)}/>
            </View>}
            {onCancel && <LinkButton title="Cancel changes" onPress={onCancel} disabled={busy}/>}
            {!sent && !signup && <View style={[s.row,{justifyContent:"center"}]}>
              <Ionicons name="lock-closed-outline" size={14} color={COLORS.textSecondary}/>
              <Text style={[s.copy,{fontSize:12}]}>Password-free sign-in</Text>
            </View>}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

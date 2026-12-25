import { themedStyles, useColors } from "@/services/appTheme";
import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { Pressable, Text, View, StyleSheet } from "react-native";
import { api, failure, useRecord } from "@/services/api";
import SettingsSection from "./SettingsSection";

type Device = { prototype_id: string; created_at: string };
export default function PrototypeSettings() {
  const COLORS = useColors();
  const s = useStyles();
  const {data, error, retry} = useRecord<Device[]>("/prototypes");
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState("");
  useFocusEffect(useCallback(() => () => {setToken(""); setConfirm("");}, []));
  async function change(key: string) {
    if (busy) return;
    if (confirm !== key) { setConfirm(key); return; }
    setBusy(true);
    setToken("");
    try {
      if (key === "new") {
        const result = await api<{token:string}>("/prototypes","POST");
        setToken(result.token);
      } else await api("/prototypes/"+key,"DELETE");
      retry();
    } catch (e) { failure(e); }
    finally { setBusy(false); setConfirm(""); }
  }
  return <SettingsSection title="RASPBERRY PI CAMERA">
    <View style={{padding:16,gap:10}}>
      <Text style={s.text}>A paired camera can send photos and GPS to your drafts. Only you can submit them.</Text>
      {error ? <Pressable onPress={retry}><Text style={s.action}>Retry loading cameras</Text></Pressable> :
        data?.map(d=><View key={d.prototype_id}>
          <Text style={s.text}>Camera {d.prototype_id.slice(0,8)} · {new Date(d.created_at).toLocaleDateString()}</Text>
          <Pressable disabled={busy} onPress={()=>change(d.prototype_id)}><Text style={s.action}>
            {confirm===d.prototype_id ? "Confirm disconnect" : "Disconnect camera"}
          </Text></Pressable>
        </View>)}
      {token ? <>
        <Text style={s.text}>Copy this private token to your Pi now. It is shown only once.</Text>
        <Text selectable style={{color:COLORS.text}}>{token}</Text>
        <Pressable onPress={()=>setToken("")}><Text style={s.action}>Hide token</Text></Pressable>
      </> : <Pressable disabled={busy} onPress={()=>change("new")}>
        <Text style={s.action}>{confirm==="new" ? "Create a private camera token" : "Pair a camera"}</Text>
      </Pressable>}
      {!!confirm && <Pressable onPress={()=>setConfirm("")}><Text style={s.action}>Cancel</Text></Pressable>}
    </View>
  </SettingsSection>;
}
const useStyles=themedStyles(COLORS => StyleSheet.create({
  text:{color:COLORS.textSecondary,lineHeight:20},
  action:{fontWeight:"600",color:COLORS.cyan,paddingVertical:12},
}));

import { themedStyles, useColors } from "@/services/appTheme";
import { useEffect, useRef, useState } from "react";
import { AppState, Platform, Pressable, Text, View, StyleSheet } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as Location from "expo-location";
import { usePreferences } from "@/services/preferences";
import { api } from "@/services/api";
import type { Draft } from "@/services/drafts";

export async function addressFor(latitude: number, longitude: number) {
  if (Platform.OS === "web") return "";
  try {
    if (!(await Location.getForegroundPermissionsAsync()).granted) return "";
    const [a] = await Location.reverseGeocodeAsync({ latitude, longitude });
    return a?.formattedAddress || [a?.street, a?.district, a?.city, a?.region, a?.postalCode].filter(Boolean).join(", ");
  } catch { return ""; }
}

function cleanup(uri?: string) {
  if (Platform.OS !== "web" && uri) {
    try { new File(uri).delete(); } catch { /* Cache may already be cleared. */ }
  }
}

export default function RoadCamera({ onDraft, onStop }: {onDraft: (d: Draft) => void; onStop: () => void}) {
  const COLORS = useColors();
  const styles = useStyles();
  const {data:prefs} = usePreferences();
  const automatic = prefs.aiDetection && prefs.autoCapture;
  const [permission, ask] = useCameraPermissions();
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState("Preparing camera…");
  const [error, setError] = useState("");
  const camera = useRef<CameraView>(null);
  const keep = useRef(false);
  const [requested, setRequested] = useState(false);
  const [enabled, setEnabled] = useState(false);
  async function start() {
    try {
      if (!prefs.attachGps) throw Error("Automatic GPS attachment is off. Use the manual report form or enable GPS attachment in Settings.");
      if (!permission?.granted && !(await ask()).granted) throw Error("Allow camera access or use manual reporting.");
      if (!(await Location.requestForegroundPermissionsAsync()).granted) throw Error("Allow location access to continue scanning.");
      setEnabled(true);
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to start camera."); }
  }
  useEffect(() => {
    if (!enabled) return;
    const sub = AppState.addEventListener("change", state => { if (state !== "active") onStop(); });
    return () => sub.remove();
  }, [enabled, onStop]);
  useEffect(() => {
    if (!ready || error || (!automatic && !requested)) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function frame() {
      let original: string | undefined, compressed: string | undefined;
      try {
        setStatus("Getting GPS estimate…");
        const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        if (!active || !camera.current) return;
        const keepFrame = keep.current;
        const captured_at = new Date().toISOString();
        const photo = await camera.current.takePictureAsync({ quality: 0.85, imageType: "jpg", shutterSound: false });
        original = photo.uri;
        if (!active) return;
        const transform = ImageManipulator.manipulate(photo.uri);
        if (Math.max(photo.width, photo.height) > 1280)
          transform.resize(photo.width > photo.height ? { width: 1280 } : { height: 1280 });
        const rendered = await transform.renderAsync();
        const jpg = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
        compressed = jpg.uri;
        rendered.release();
        transform.release();
        if (!active) return;
        setStatus(keepFrame ? "Saving photo for review…" : "Checking the road…");
        const form = new FormData();
        form.append("payload", JSON.stringify({ latitude: coords.latitude, longitude: coords.longitude, captured_at, keep: keepFrame }));
        if (Platform.OS === "web") form.append("image", await (await fetch(jpg.uri)).blob(), "frame.jpg");
        else form.append("image", new File(jpg.uri));
        if (!active) return;
        const result = await api<Draft | {detected: false}>("/reports/analyze", "POST", form);
        if (!active) return;
        if ("id" in result) { onDraft(result); return; }
        setStatus("No confident match yet. Keep checking the road yourself.");
        timer = setTimeout(frame, keep.current ? 100 : 2400);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Scan failed. Try a manual report.");
      } finally {
        cleanup(original);
        cleanup(compressed);
      }
    }
    timer = setTimeout(frame, 400);
    return () => { active = false; clearTimeout(timer); };
  }, [ready, error, onDraft, automatic, requested]);
  return <View style={styles.box}>
    <Text style={styles.title}>Road scan</Text>
    <Text style={styles.copy}>Use only while safely parked or as a passenger. Frames and GPS go to your RoadNexus server. A match saves a private draft. No automatic submission.</Text>
    {!!error ? <Text style={{color: COLORS.orange}}>{error}</Text> : enabled ? <>
      <CameraView style={{height: 320}} ref={camera} facing="back" onCameraReady={() => setReady(true)}
        onMountError={() => setError("Camera unavailable. Close other camera apps and retry.")} />
      <Text style={styles.copy}>{status}</Text>
      <Pressable disabled={requested || !ready} style={styles.button} onPress={() => { keep.current = true; setRequested(true); }}>
        <Text style={styles.action}>{requested ? "Capturing next frame…" : automatic ? "Keep next photo for review" : "Take photo for review"}</Text>
      </Pressable>
    </> : <Pressable onPress={start} style={styles.button}><Text style={styles.action}>Start camera & GPS</Text></Pressable>}
    <Pressable onPress={onStop} style={{padding:12}}><Text style={styles.action}>{enabled ? "Stop scan" : "Back to report"}</Text></Pressable>
  </View>;
}
const useStyles = themedStyles(COLORS => StyleSheet.create({
  box: {gap:14, backgroundColor:COLORS.surface, padding:16, borderRadius:20},
  title: {fontSize:20,fontWeight:"700",color:COLORS.text},
  copy: {color:COLORS.textSecondary,lineHeight:21},
  button: {backgroundColor:COLORS.primaryDark,borderRadius:14,padding:15},
  action: {color:COLORS.text,fontWeight:"700",textAlign:"center"},
}));

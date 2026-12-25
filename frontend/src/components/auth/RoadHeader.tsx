import { useColors } from "@/services/appTheme";
import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

// A winding road at blue hour. Keep the wordmark native for crisp text at every scale.
const art = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="540" height="192" viewBox="0 0 540 192">
 <defs>
 <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#0e1d43"/><stop offset=".58" stop-color="#315bb0"/><stop offset="1" stop-color="#77e2ee"/></linearGradient>
 <linearGradient id="shade"><stop stop-color="#0c1935"/><stop offset="1" stop-color="#0c1935" stop-opacity="0"/></linearGradient>
 </defs>
 <rect width="540" height="192" fill="url(#sky)"/>
 <circle cx="391" cy="87" r="66" fill="#9adcff" opacity=".09"/>
 <circle cx="391" cy="87" r="48" fill="#9adcff" opacity=".13"/>
 <circle cx="391" cy="87" r="33" fill="#fff2d2"/>
 <path fill="#3966a7" d="M0 150L210 100 259 117 310 76 368 113 400 90 419 99 500 50 540 78V192H0Z"/>
 <path fill="#20417d" d="M0 112L153 68 245 118 312 100 380 131 470 84 540 108V192H0Z"/>
 <path fill="#102952" d="M0 70Q180 120 362 133Q460 122 540 79V192H0Z"/>
 <path fill="#0a1730" d="M0 95L303 147 540 121V192H0Z"/>
 <path fill="#334f74" d="M370 131C466 139 235 143 390 192H175C154 142 449 141 370 131Z"/>
 <path fill="none" stroke="#69ebff" stroke-width="2" d="M370 131C466 139 235 143 390 192"/>
 <path fill="none" stroke="#ffb580" stroke-width="3" d="M370 131C449 141 154 142 175 192"/>
 <path fill="none" stroke="white" stroke-width="2" stroke-dasharray="9 9" d="M270 192C164 143 451 139 370 131"/>
 <rect width="340" height="192" fill="url(#shade)"/>
 <path d="M287 41h3m38 14h2m110-25h3m36 19h2m-225 22h3" stroke="white" stroke-width="2"/>
</svg>`);

export default function RoadHeader({ compact }: { compact: boolean }) {
  const COLORS = useColors();
  return <View style={{height: compact ? 86 : 156, justifyContent: "center", overflow: "hidden"}}>
    <Image source={{uri:art}} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="right center" />
    <View style={{flexDirection:"row", alignItems:"center", paddingHorizontal:22, gap:9}}>
      <Ionicons name="navigate-circle" size={34} color={COLORS.cyan} />
      <Text style={{fontSize:23, letterSpacing:-0.9, fontWeight:"800", color:COLORS.onSolid}}>RoadNexus</Text>
    </View>
  </View>;
}

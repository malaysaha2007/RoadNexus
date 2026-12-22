import { Pressable, View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { COLORS } from "@/constants/colors";
import { usePreferences } from "@/services/preferences";
import { useInbox } from "@/services/inbox";

export default function SafetyAlertCard() {
  const { nearby, offline, checked, enabled, accuracy, refresh } = useInbox();
  const {data:{hazardDistance}} = usePreferences();
  const first = nearby[0];
  const tint = first || offline ? "#ffbf65" : "#77dbf4";
  const title = offline ? "Alerts unavailable · Tap to retry" : !checked ? "Checking nearby reports…"
    : !enabled ? "Road hazard alerts are off" : first ? first.title+" · ~"+first.metres+" m"
    : "No active reports within "+hazardDistance+" m";
  return (
    <Pressable accessibilityRole="button" style={styles.card} onPress={()=>{
      if (offline) refresh();
      else if (!enabled) router.push("/settings");
      else router.push("/notifications");
    }}>
      <View style={[styles.icon,{backgroundColor:first?"#372c20":"#143450"}]}>
        <Ionicons name={first?"warning-outline":"locate-outline"} size={25} color={tint}/>
      </View>
      <View style={styles.content}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.description}>
          {offline ? "Check your connection." : !enabled ? "Enable alerts in Settings." :
            (first ? first.status+" · "+nearby.length+" nearby" : "Checking every 12 seconds") +
            (accuracy!=null ? " · Location ±"+Math.round(accuracy)+" m" : "")}
        </Text>
        {accuracy!=null && accuracy>hazardDistance && <Text style={{color:"#ffc56a",fontSize:12}}>Location estimate is wider than the alert radius.</Text>}
      </View>
      <Ionicons name="chevron-forward" color={tint} size={18}/>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 15,
    marginBottom: 25,
  },
  icon: {
    height: 46,
    width: 46,
    borderRadius: 14,
    backgroundColor: "#15372F",
    justifyContent: "center",
    alignItems: "center",
  },
  content: {
    flex: 1,
  },
  title: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "700",
  },
  description: {
    color: COLORS.textSecondary,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 5,
  },
  indicator: {
    width: 7,
    height: 7,
    borderRadius: 5,
    backgroundColor: COLORS.green,
  },
});

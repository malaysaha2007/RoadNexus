
import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../../constants/colors";

export default function SafetyAlertCard() {
  return (
    <View style={styles.card}>
      <View style={styles.icon}>
        <Ionicons
          name="shield-checkmark-outline"
          size={25}
          color={COLORS.green}
        />
      </View>

      <View style={styles.content}>
        <Text style={styles.title}>No active alerts</Text>
        <Text style={styles.description}>
          You're all clear. Detected road hazards will appear here.
        </Text>
      </View>

      <View style={styles.indicator} />
    </View>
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

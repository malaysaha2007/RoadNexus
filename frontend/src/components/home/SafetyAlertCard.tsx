import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { COLORS } from "../../constants/colors";

export default function SafetyAlertCard() {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Open safety dashboard"
      onPress={() => router.push("/dashboard")}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.iconWrap}>
        <Ionicons name="warning-outline" size={25} color={COLORS.orange} />
      </View>

      <View style={styles.content}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>Hazard monitoring offline</Text>
          <View style={styles.dot} />
        </View>
        <Text style={styles.description}>
          The live hazard feed is not connected. This does not confirm that the road is clear.
        </Text>
        <Text style={styles.actionText}>View safety dashboard  ›</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 15,
    marginBottom: 26,
  },
  iconWrap: {
    height: 48,
    width: 48,
    borderRadius: 15,
    backgroundColor: "#382F20",
    justifyContent: "center",
    alignItems: "center",
  },
  content: {
    flex: 1,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  title: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "800",
    flex: 1,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.orange,
  },
  description: {
    color: COLORS.textSecondary,
    fontSize: 10,
    lineHeight: 16,
    marginTop: 6,
  },
  actionText: {
    color: COLORS.cyan,
    fontSize: 10,
    fontWeight: "800",
    marginTop: 10,
  },
  pressed: {
    opacity: 0.78,
  },
});

import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { COLORS } from "../../constants/colors";

export default function HelpLocationCard() {
  return (
    <View style={styles.card}>
      <View style={styles.iconContainer}>
        <Ionicons
          name="navigate-outline"
          size={23}
          color={COLORS.cyan}
        />
      </View>

      <View style={styles.content}>
        <Text style={styles.title}>Your Current Location</Text>

        <Text style={styles.description}>
          Your GPS location will be attached to the assistance request.
        </Text>

        <Text style={styles.status}>
          GPS integration pending
        </Text>
      </View>

      <Ionicons
        name="time-outline"
        size={19}
        color={COLORS.orange}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 15,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 17,
  },

  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: "#123247",
    justifyContent: "center",
    alignItems: "center",
  },

  content: {
    flex: 1,
  },

  title: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "700",
  },

  description: {
    color: COLORS.textSecondary,
    fontSize: 10,
    lineHeight: 15,
    marginTop: 4,
  },

  status: {
    color: COLORS.orange,
    fontSize: 9,
    fontWeight: "600",
    marginTop: 6,
  },
});

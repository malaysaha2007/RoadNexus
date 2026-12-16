import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { COLORS } from "../../constants/colors";

export default function EmergencyNotice() {
  return (
    <View style={styles.container}>
      <View style={styles.iconContainer}>
        <Ionicons
          name="information-circle-outline"
          size={22}
          color={COLORS.orange}
        />
      </View>

      <View style={styles.content}>
        <Text style={styles.title}>Emergency Assistance</Text>

        <Text style={styles.description}>
          If you are in immediate danger, contact local emergency
          services directly. RoadNexus assistance requests are
          saved only to your history.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#292719",
    borderWidth: 1,
    borderColor: "#66501F",
    borderRadius: 15,
    padding: 14,
    gap: 11,
    marginBottom: 22,
  },

  iconContainer: {
    marginTop: 1,
  },

  content: {
    flex: 1,
  },

  title: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 5,
  },

  description: {
    color: "#D6C9A5",
    fontSize: 10,
    lineHeight: 16,
  },
});

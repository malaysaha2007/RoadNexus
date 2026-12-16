import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { COLORS } from "../../constants/colors";

export default function DashboardHeader() {
  return (
    <View style={styles.container}>
      <View style={styles.heading}>
        <Text style={styles.label}>ROADNEXUS / ANALYTICS</Text>

        <Text style={styles.title}>Dashboard</Text>

        <Text style={styles.subtitle}>
          Your connected road safety overview
        </Text>
      </View>

      <View style={styles.iconContainer}>
        <Ionicons
          name="stats-chart-outline"
          size={25}
          color={COLORS.cyan}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 26,
  },
  heading: {
    flex: 1,
  },
  label: {
    color: COLORS.cyan,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  title: {
    color: COLORS.white,
    fontSize: 27,
    fontWeight: "800",
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 6,
  },
  iconContainer: {
    width: 49,
    height: 49,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceLight,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: "center",
    alignItems: "center",
  },
});

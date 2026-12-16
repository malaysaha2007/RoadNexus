import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { COLORS } from "../../constants/colors";

export default function TripActivityCard() {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.iconContainer}>
          <Ionicons
            name="navigate-outline"
            size={20}
            color={COLORS.cyan}
          />
        </View>

        <View style={styles.heading}>
          <Text style={styles.title}>Trip Activity</Text>
          <Text style={styles.subtitle}>
            Your driving statistics
          </Text>
        </View>

        <Ionicons
          name="calendar-outline"
          size={19}
          color={COLORS.textSecondary}
        />
      </View>

      <View style={styles.stats}>
        <View style={styles.stat}>
          <Text style={styles.label}>TOTAL DISTANCE</Text>
          <Text style={styles.value}>-- km</Text>
        </View>

        <View style={styles.divider} />

        <View style={styles.stat}>
          <Text style={styles.label}>TOTAL TRIPS</Text>
          <Text style={styles.value}>--</Text>
        </View>

        <View style={styles.divider} />

        <View style={styles.stat}>
          <Text style={styles.label}>DRIVING TIME</Text>
          <Text style={styles.value}>--</Text>
        </View>
      </View>

      <View style={styles.note}>
        <Ionicons
          name="information-circle-outline"
          size={15}
          color={COLORS.textSecondary}
        />

        <Text style={styles.noteText}>
          Trip analytics will be available once trip tracking
          is connected.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 17,
    padding: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceLight,
    justifyContent: "center",
    alignItems: "center",
  },
  heading: {
    flex: 1,
    marginLeft: 11,
  },
  title: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "800",
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 10,
    marginTop: 4,
  },
  stats: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 23,
    marginBottom: 18,
  },
  stat: {
    flex: 1,
    alignItems: "center",
  },
  label: {
    color: COLORS.textSecondary,
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 0.4,
    textAlign: "center",
  },
  value: {
    color: COLORS.white,
    fontSize: 19,
    fontWeight: "800",
    marginTop: 9,
  },
  divider: {
    width: 1,
    height: 36,
    backgroundColor: COLORS.border,
  },
  note: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surfaceLight,
    padding: 10,
    borderRadius: 10,
    gap: 7,
  },
  noteText: {
    color: COLORS.textSecondary,
    fontSize: 9,
    flex: 1,
    lineHeight: 14,
  },
});

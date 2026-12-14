import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { COLORS } from "../../constants/colors";
import { VEHICLE_DATA, VEHICLE_METRICS } from "../../constants/homeData";

export default function VehicleCard() {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.vehicleIdentity}>
          <Text style={styles.name}>{VEHICLE_DATA.name}</Text>
          <Text style={styles.registration}>{VEHICLE_DATA.registrationNumber}</Text>
          <Text style={styles.profileLabel}>SAMPLE VEHICLE PROFILE</Text>
        </View>
        <View style={styles.statusBadge}>
          <View style={styles.statusDot} />
          <Text style={styles.statusText}>DEMO MODE</Text>
        </View>
      </View>

      <View style={styles.vehicleVisual}>
        <View style={styles.carCircle}>
          <Ionicons name="car-sport" size={70} color={COLORS.primary} />
        </View>
        <Text style={styles.visualCaption}>VEHICLE OVERVIEW</Text>
        <Text style={styles.visualHint}>Vehicle telemetry is waiting for device pairing</Text>
      </View>

      <View style={styles.metrics}>
        {VEHICLE_METRICS.map((metric, index) => (
          <View key={metric.label} style={[styles.metric, index > 0 && styles.metricDivider]}>
            <Ionicons name={metric.icon} size={20} color={COLORS.cyan} />
            <View style={styles.metricValueRow}>
              <Text style={styles.value}>{metric.value}</Text>
              <Text style={styles.unit}>{metric.unit}</Text>
            </View>
            <Text style={styles.label}>{metric.label}</Text>
          </View>
        ))}
      </View>

      <View style={styles.cardFooter}>
        <View style={styles.noteRow}>
          <Ionicons name="information-circle-outline" size={15} color={COLORS.textSecondary} />
          <Text style={styles.note}>No live vehicle data is being received.</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/settings")}
          style={({ pressed }) => [styles.setupButton, pressed && styles.pressed]}
        >
          <Text style={styles.setupText}>Vehicle setup</Text>
          <Ionicons name="chevron-forward" size={14} color={COLORS.cyan} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 22,
    padding: 17,
    marginBottom: 26,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  vehicleIdentity: {
    flex: 1,
  },
  name: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: "800",
  },
  registration: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 5,
    letterSpacing: 1.1,
  },
  profileLabel: {
    color: COLORS.textSecondary,
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 1,
    marginTop: 5,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#382F20",
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.orange,
  },
  statusText: {
    color: COLORS.orange,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  vehicleVisual: {
    alignItems: "center",
    paddingVertical: 20,
  },
  carCircle: {
    height: 112,
    width: 112,
    borderRadius: 56,
    backgroundColor: "#142B4A",
    justifyContent: "center",
    alignItems: "center",
  },
  visualCaption: {
    color: COLORS.textSecondary,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 2,
    marginTop: 11,
  },
  visualHint: {
    color: COLORS.textSecondary,
    fontSize: 9,
    marginTop: 5,
    textAlign: "center",
  },
  metrics: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 17,
  },
  metric: {
    flex: 1,
    alignItems: "center",
    gap: 6,
  },
  metricDivider: {
    borderLeftWidth: 1,
    borderLeftColor: COLORS.border,
  },
  metricValueRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 3,
  },
  value: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: "800",
  },
  unit: {
    color: COLORS.textSecondary,
    fontSize: 9,
  },
  label: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: "600",
  },
  cardFooter: {
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: 12,
  },
  noteRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  note: {
    color: COLORS.textSecondary,
    fontSize: 9,
    flex: 1,
  },
  setupButton: {
    alignSelf: "flex-end",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 4,
  },
  setupText: {
    color: COLORS.cyan,
    fontSize: 10,
    fontWeight: "800",
  },
  pressed: {
    opacity: 0.7,
  },
});

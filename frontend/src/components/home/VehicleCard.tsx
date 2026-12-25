import { themedStyles, useColors } from "@/services/appTheme";
import { useInbox } from "@/services/inbox";
import type { StoredProfile } from "../../types/profile";

import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  VEHICLE_DATA,
  VEHICLE_METRICS,
} from "../../constants/homeData";

export default function VehicleCard({ data, error }: { data?: StoredProfile | null; error: boolean }) {
  const COLORS = useColors();
  const styles = useStyles();
  const {ready}=useInbox();
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={{flex:1}}>
          <Text numberOfLines={2} style={styles.name}>{data?.vehicleName || VEHICLE_DATA.name}</Text>
          {!!data?.vehicleType && <Text style={styles.registration}>{data.vehicleType} / {data.vehicleColor}</Text>}
          <Text style={styles.registration}>
            {error ? "Offline" : data?.vehicleNumber ?? "Set up in Settings"}
          </Text>
        </View>

        <View style={styles.status}>
          <View style={styles.statusDot} />
          <Text style={styles.statusText}>
            {"No telemetry"}
          </Text>
        </View>
      </View>

      <View style={styles.car}>
        <View style={styles.carCircle}>
          <Ionicons
            name="car-sport"
            size={76}
            color={COLORS.highlight}
          />
        </View>
        <Text style={styles.carCaption}>
          VEHICLE OVERVIEW
        </Text>
      </View>

      <View style={styles.metrics}>
        {VEHICLE_METRICS.map((metric, index) => (
          <View key={metric.label} style={styles.metric}>
            <Ionicons
              name={metric.icon}
              size={19}
              color={COLORS.cyan}
            />

            <Text style={styles.value}>
              {metric.label==="GPS" ? (ready ? "On" : "Off") : metric.value}
              <Text style={styles.unit}> {metric.label==="GPS" ? "" : metric.unit}</Text>
            </Text>

            <Text style={styles.label}>{metric.label}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.note}>
        Vehicle integration pending
      </Text>
    </View>
  );
}

const useStyles = themedStyles(COLORS => StyleSheet.create({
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
    justifyContent: "space-between",
    alignItems: "center",
  },
  name: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: "800",
  },
  registration: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 5,
    letterSpacing: 1,
  },
  status: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.surfaceLight,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 10,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 5,
    backgroundColor: COLORS.orange,
  },
  statusText: {
    color: COLORS.orange,
    fontSize: 9,
    fontWeight: "700",
  },
  car: {
    alignItems: "center",
    paddingVertical: 21,
  },
  carCircle: {
    height: 110,
    width: 110,
    borderRadius: 55,
    backgroundColor: COLORS.surfaceLight,
    justifyContent: "center",
    alignItems: "center",
  },
  carCaption: {
    color: COLORS.textSecondary,
    fontSize: 9,
    letterSpacing: 2,
    marginTop: 12,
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
  value: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
  },
  unit: {
    color: COLORS.textSecondary,
    fontSize: 9,
    fontWeight: "500",
  },
  label: {
    color: COLORS.textSecondary,
    fontSize: 10,
  },
  note: {
    textAlign: "center",
    color: COLORS.textSecondary,
    fontSize: 9,
    marginTop: 17,
  },
}));

import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { COLORS } from "../../constants/colors";

export default function NetworkStatusCard() {
  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.iconContainer}>
          <Ionicons
            name="radio-outline"
            size={23}
            color={COLORS.cyan}
          />
        </View>

        <View style={styles.heading}>
          <Text style={styles.title}>V2V Network</Text>
          <Text style={styles.subtitle}>
            Vehicle-to-vehicle ecosystem
          </Text>
        </View>

        <View style={styles.status}>
          <View style={styles.dot} />
          <Text style={styles.statusText}>
            Not connected
          </Text>
        </View>
      </View>

      <View style={styles.divider} />

      <View style={styles.networkInfo}>
        <View style={styles.infoRow}>
          <Ionicons
            name="car-outline"
            size={17}
            color={COLORS.textSecondary}
          />
          <Text style={styles.infoLabel}>
            Nearby vehicles
          </Text>
          <Text style={styles.infoValue}>--</Text>
        </View>

        <View style={styles.infoRow}>
          <Ionicons
            name="radio"
            size={17}
            color={COLORS.textSecondary}
          />
          <Text style={styles.infoLabel}>
            Network status
          </Text>
          <Text style={styles.pendingValue}>
            Awaiting connection
          </Text>
        </View>

        <View style={styles.infoRow}>
          <Ionicons
            name="shield-checkmark-outline"
            size={17}
            color={COLORS.textSecondary}
          />
          <Text style={styles.infoLabel}>
            Safety data sync
          </Text>
          <Text style={styles.infoValue}>--</Text>
        </View>
      </View>

      <View style={styles.footer}>
        <Ionicons
          name="information-circle-outline"
          size={14}
          color={COLORS.cyan}
        />

        <Text style={styles.footerText}>
          Network information will appear when V2V services
          are connected.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 15,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  iconContainer: {
    width: 43,
    height: 43,
    borderRadius: 13,
    backgroundColor: COLORS.surfaceLight,
    alignItems: "center",
    justifyContent: "center",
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
  status: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.surfaceLight,
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 20,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 5,
    backgroundColor: COLORS.orange,
  },
  statusText: {
    color: COLORS.textSecondary,
    fontSize: 8,
    fontWeight: "700",
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 16,
  },
  networkInfo: {
    gap: 15,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  infoLabel: {
    flex: 1,
    color: COLORS.textSecondary,
    fontSize: 11,
  },
  infoValue: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: "700",
  },
  pendingValue: {
    color: COLORS.orange,
    fontSize: 10,
    fontWeight: "700",
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 17,
    backgroundColor: COLORS.surfaceLight,
    padding: 10,
    borderRadius: 10,
  },
  footerText: {
    color: COLORS.textSecondary,
    fontSize: 9,
    flex: 1,
    lineHeight: 14,
  },
});

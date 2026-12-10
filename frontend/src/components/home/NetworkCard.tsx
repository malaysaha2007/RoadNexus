
import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../../constants/colors";

export default function NetworkCard() {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.icon}>
          <Ionicons
            name="git-network-outline"
            size={25}
            color={COLORS.cyan}
          />
        </View>

        <View style={styles.info}>
          <Text style={styles.title}>RoadNexus Network</Text>
          <Text style={styles.subtitle}>
            Cooperative vehicle communication
          </Text>
        </View>
      </View>

      <View style={styles.divider} />

      <View style={styles.statusRow}>
        <Text style={styles.statusLabel}>Network availability</Text>
        <Text style={styles.statusValue}>Not connected</Text>
      </View>

      <Text style={styles.note}>
        V2V integration will be enabled in a future update.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 19,
    padding: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  icon: {
    height: 46,
    width: 46,
    borderRadius: 14,
    backgroundColor: "#103247",
    justifyContent: "center",
    alignItems: "center",
  },
  info: {
    flex: 1,
  },
  title: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "700",
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 10,
    marginTop: 5,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 16,
  },
  statusRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  statusLabel: {
    color: COLORS.textSecondary,
    fontSize: 11,
  },
  statusValue: {
    color: COLORS.orange,
    fontSize: 11,
    fontWeight: "700",
  },
  note: {
    color: COLORS.textSecondary,
    fontSize: 10,
    marginTop: 12,
  },
});

import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { COLORS } from "../../constants/colors";
import { useRoad } from "@/services/road";

export default function NetworkCard() {
  const { snapshot, failed } = useRoad();
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.iconWrap}>
          <Ionicons name="git-network-outline" size={25} color={COLORS.cyan} />
        </View>
        <View style={styles.info}>
          <Text style={styles.title}>RoadNexus V2V Network</Text>
          <Text style={styles.subtitle}>Cooperative vehicle communication</Text>
        </View>
        <View style={styles.offlineBadge}>
          <View style={styles.offlineDot} />
          <Text style={styles.offlineText}>OFFLINE</Text>
        </View>
      </View>

      <View style={styles.divider} />

      <View style={styles.statusRow}>
        <Text style={styles.statusLabel}>Network service</Text>
        <Text style={styles.statusValue}>Not connected</Text>
      </View>
      <Text style={styles.note}>
        Direct vehicle links are offline. Peer radar uses the RoadNexus server to automatically share your approximate direction and distance with nearby users while the app is open.
      </Text>
      <View style={styles.statusRow}>
        <Text style={styles.statusLabel}>Peer radar</Text>
        <Text style={[styles.statusValue, snapshot && { color: COLORS.cyan }]}>
          {snapshot ? `Active · ${snapshot.peers.length} nearby` : failed ? "Reconnecting…" : "Connecting…"}
        </Text>
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push("/dashboard")}
        style={({ pressed }) => [styles.detailsButton, pressed && styles.pressed]}
      >
        <Text style={styles.detailsText}>View system status</Text>
        <Ionicons name="arrow-forward" size={14} color={COLORS.cyan} />
      </Pressable>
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
    marginBottom: 26,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  iconWrap: {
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
    fontSize: 13,
    fontWeight: "800",
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 9,
    marginTop: 5,
  },
  offlineBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#382F20",
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
  },
  offlineDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.orange,
  },
  offlineText: {
    color: COLORS.orange,
    fontSize: 8,
    fontWeight: "800",
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 15,
  },
  statusRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  statusLabel: {
    color: COLORS.textSecondary,
    fontSize: 10,
  },
  statusValue: {
    color: COLORS.orange,
    fontSize: 10,
    fontWeight: "800",
  },
  note: {
    color: COLORS.textSecondary,
    fontSize: 10,
    lineHeight: 16,
    marginTop: 10,
  },
  detailsButton: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 12,
    paddingVertical: 3,
  },
  detailsText: {
    color: COLORS.cyan,
    fontSize: 10,
    fontWeight: "800",
  },
  pressed: {
    opacity: 0.7,
  },
});

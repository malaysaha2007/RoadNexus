import { themedStyles, useColors } from "@/services/appTheme";
import { useInbox } from "@/services/inbox";
import { useRecord } from "@/services/api";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { HomeIcon } from "../../types/home";

type ReadinessItem = {
  icon: HomeIcon;
  label: string;
  value: string;
};

export default function SystemReadinessCard() {
  const COLORS = useColors();
  const styles = useStyles();
  const { ready, checked, offline, enabled } = useInbox();
  const {data,error} = useRecord<unknown[]>("/prototypes");
  const items: ReadinessItem[] = [
    {icon:"hardware-chip-outline",label:"DEVICE",value:error ? "Unknown" : !data ? "Checking" : data.length ? "Paired" : "Not paired"},
    {icon:"navigate-outline",label:"GPS",value:ready ? "Active" : "Waiting"},
    {icon:"git-network-outline",label:"V2V",value:"Offline"},
  ];
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>SYSTEM READINESS</Text>
          <Text style={styles.subtitle}>Connection overview</Text>
        </View>
        <View style={styles.previewBadge}>
          <View style={styles.previewDot} />
          <Text style={styles.previewText}>{offline ? "OFFLINE" : checked ? "ONLINE" : "CHECKING"}</Text>
        </View>
      </View>

      <View style={styles.itemsRow}>
        {items.map((item) => (
          <View key={item.label} style={styles.item}>
            <View style={styles.iconWrap}>
              <Ionicons name={item.icon} size={18} color={COLORS.cyan} />
            </View>
            <Text style={styles.itemLabel}>{item.label}</Text>
            <Text style={styles.itemValue}>{item.value}</Text>
          </View>
        ))}
      </View>

      <View style={styles.noticeRow}>
        <Ionicons name="information-circle-outline" size={15} color={COLORS.textSecondary} />
        <Text style={styles.notice}>
          {offline ? "Cannot reach the alert service." : !enabled ? "Nearby alerts are off in Settings." : "Nearby reports use the RoadNexus server. Direct vehicle links are offline."}
        </Text>
      </View>
    </View>
  );
}

const useStyles = themedStyles(COLORS => StyleSheet.create({
  card: {
    backgroundColor: COLORS.surfaceLight,
    borderColor: COLORS.border,
    borderWidth: 1,
    borderRadius: 20,
    padding: 15,
    marginBottom: 25,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  title: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.15,
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 10,
    marginTop: 4,
  },
  previewBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: COLORS.successSurface,
  },
  previewDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.orange,
  },
  previewText: {
    color: COLORS.orange,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  itemsRow: {
    flexDirection: "row",
    gap: 8,
  },
  item: {
    flex: 1,
    minHeight: 94,
    backgroundColor: COLORS.surface,
    borderRadius: 13,
    paddingHorizontal: 7,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrap: {
    width: 31,
    height: 31,
    borderRadius: 10,
    backgroundColor: COLORS.tint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 7,
  },
  itemLabel: {
    color: COLORS.textSecondary,
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  itemValue: {
    color: COLORS.orange,
    fontSize: 9,
    fontWeight: "700",
    marginTop: 4,
    textAlign: "center",
  },
  noticeRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 7,
    marginTop: 12,
  },
  notice: {
    flex: 1,
    color: COLORS.textSecondary,
    fontSize: 9,
    lineHeight: 14,
  },
}));

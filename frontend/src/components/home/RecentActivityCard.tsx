import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { COLORS } from "../../constants/colors";
import { useActivity } from "@/services/activity";

function formatActivityDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString();
}

export default function RecentActivityCard() {
  const {activities: recent, reportCount, helpCount, isLoading, loadError} = useActivity();
  const activities = recent.slice(0,3);
  const totalCount = reportCount + helpCount;
  const hasActivities = activities.length > 0;
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.iconWrap}>
          <Ionicons name="time-outline" size={25} color={COLORS.cyan} />
        </View>
        <View style={styles.content}>
          <Text style={styles.title}>
            {isLoading
              ? "Loading recent activity"
              : loadError
                ? "Activity unavailable"
                : totalCount > 0
                  ? `${totalCount} saved ${totalCount === 1 ? "activity" : "activities"}`
                  : "No recent activity"}
          </Text>
          <Text style={styles.description}>
            {isLoading
              ? "Checking reports and assistance requests in your account…"
              : loadError
                ? "Activity history could not be loaded. Please try again."
                : totalCount > 0
                  ? `${reportCount} ${reportCount === 1 ? "hazard report" : "hazard reports"} · ${helpCount} ${helpCount === 1 ? "help request" : "help requests"} in your account.`
                  : "Your reports and assistance requests will appear here."}
          </Text>
        </View>
      </View>

      {isLoading ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={COLORS.cyan} />
          <Text style={styles.metaText}>Loading history</Text>
        </View>
      ) : null}

      {!isLoading && hasActivities ? (
        <View style={styles.activityList}>
          {activities.map((activity) => (
            <View key={activity.id} style={styles.activityRow}>
              <View style={styles.activityIcon}>
                <Ionicons name={activity.icon} size={17} color={COLORS.cyan} />
              </View>
              <View style={styles.activityDetails}>
                <View style={styles.activityTitleRow}>
                  <Text style={styles.activityTitle} numberOfLines={1}>
                    {activity.title}
                  </Text>
                  <View
                    style={[
                      styles.badge,
                      { borderColor: `${activity.badgeColor}66` },
                    ]}
                  >
                    <View style={[styles.badgeDot, { backgroundColor: activity.badgeColor }]} />
                    <Text style={[styles.badgeText, { color: activity.badgeColor }]}>
                      {activity.badge}
                    </Text>
                  </View>
                </View>
                <Text style={styles.activityType}>
                  {activity.kind === "report" ? "Hazard report" : "Assistance request"}
                </Text>
                <Text style={styles.activityLocation} numberOfLines={1}>
                  {activity.location}
                </Text>
                <Text style={styles.activityDate}>
                  {formatActivityDate(activity.occurredAt)}
                </Text>
              </View>
            </View>
          ))}
          <Text style={styles.localNote}>
            Showing the latest {activities.length}
          </Text>
        </View>
      ) : null}

      <Pressable accessibilityRole="button" onPress={()=>router.push("/dashboard")} style={{paddingVertical:14}}>
        <Text style={styles.actionText}>View dashboard →</Text>
      </Pressable>
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/report")}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          <Text style={styles.actionText}>Report a hazard</Text>
          <Ionicons name="arrow-forward" size={14} color={COLORS.cyan} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/help")}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          <Text style={styles.actionText}>Request help</Text>
          <Ionicons name="arrow-forward" size={14} color={COLORS.cyan} />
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
    borderRadius: 19,
    padding: 15,
    marginBottom: 10,
  },
  header: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  iconWrap: {
    height: 48,
    width: 48,
    borderRadius: 14,
    backgroundColor: "#103247",
    alignItems: "center",
    justifyContent: "center",
  },
  content: { flex: 1, paddingTop: 2 },
  title: { color: COLORS.white, fontSize: 13, fontWeight: "800" },
  description: { color: COLORS.textSecondary, fontSize: 10, lineHeight: 16, marginTop: 5 },
  loadingRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 13 },
  metaText: { color: COLORS.textSecondary, fontSize: 10 },
  activityList: {
    marginTop: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 5,
  },
  activityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#1C2C46",
  },
  activityIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#103247",
    alignItems: "center",
    justifyContent: "center",
  },
  activityDetails: { flex: 1, gap: 3 },
  activityTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  activityTitle: { flex: 1, color: COLORS.white, fontSize: 11, fontWeight: "800" },
  activityType: { color: COLORS.cyan, fontSize: 9, fontWeight: "700" },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  badgeDot: { width: 6, height: 6, borderRadius: 3 },
  badgeText: { fontSize: 9, fontWeight: "700" },
  activityLocation: { color: COLORS.textSecondary, fontSize: 10 },
  activityDate: { color: "#71839C", fontSize: 9 },
  localNote: { color: "#71839C", fontSize: 9, marginTop: 9 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 18, marginTop: 12 },
  action: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 7, paddingVertical: 3 },
  actionText: { color: COLORS.cyan, fontSize: 10, fontWeight: "800" },
  pressed: { opacity: 0.7 },
});

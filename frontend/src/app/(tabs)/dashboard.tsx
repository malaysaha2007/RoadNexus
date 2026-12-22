import { useState } from "react";
import RoadAssistant from "@/components/dashboard/RoadAssistant";
import ActivityCalendar from "@/components/dashboard/ActivityCalendar";
import { Ionicons } from "@expo/vector-icons";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { COLORS } from "@/constants/colors";
import { ratings, useActivity } from "@/services/activity";

const periods = { "7 days": "7", "30 days": "30", "All time": "all" };
const severityColors = { ...ratings, Unrated: COLORS.textSecondary };

export default function DashboardScreen() {
  const [period, setPeriod] = useState("all");
  const [kind, setKind] = useState<"Report" | "Help">("Report");
  const { activities, counts, reportCount, helpCount, isLoading, loadError } = useActivity(period);
  const activityCount = reportCount + helpCount;
  const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const daily = weekdays.map(() => 0);
  const activeDates = new Set<string>();
  let dated = 0;
  for (const activity of activities) {
    const date = new Date(activity.occurredAt);
    const day = date.getDay();
    if (Number.isNaN(day)) continue;
    activeDates.add(date.toDateString());
    daily[(day + 6) % 7]++;
    dated++;
  }
  const peak = Math.max(1, ...daily);
  const details = [
    { icon: "calendar-outline", label: "Active days", value: dated ? activeDates.size : "—" },
    { icon: "location-outline", label: "With location", value: activities.filter(a => a.hasLocation).length + " of " + activities.length },
    { icon: "attach-outline", label: "With attachments", value: activities.filter(a => a.files > 0).length + " of " + activities.length },
  ] as const;
  const severity = Object.entries(severityColors).map(([label, color]) => ({
    label, color,
    count: counts.reduce((sum, row) =>
      row.kind === "Report" && (row.severity ?? "Unrated") === label ? sum + row.total : sum, 0),
  })).filter(item => item.count > 0);
  const priority = severity.reduce((sum, item) =>
    item.label === "High" || item.label === "Critical" ? sum + item.count : sum, 0);

  const selected = !reportCount ? "Help" : !helpCount ? "Report" : kind;
  const total = selected === "Report" ? reportCount : helpCount;
  const groups = new Map<string, number>();
  for (const row of counts) {
    if (row.kind === selected) groups.set(row.title, (groups.get(row.title) ?? 0) + row.total);
  }
  const ranked = Array.from(groups).sort((a, b) => b[1] - a[1]);

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <StatusBar style="light" />
      <RoadAssistant />
      <View style={s.row}>
        <Text accessibilityRole="header" style={s.title}>My activity</Text>
      </View>
      <View style={s.periods}>
        {Object.entries(periods).map(([label, value]) => (
          <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: period === value }}
            onPress={() => setPeriod(value)} style={[s.option, period === value && s.active]}>
            <Text style={[s.optionText, period === value && s.highlight]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {loadError ? (
        <View style={s.message}>
          <Text style={s.heading}>Couldn’t load your dashboard</Text>
          <Text style={s.caption}>Retrying automatically...</Text>
        </View>
      ) : isLoading ? (
        <ActivityIndicator accessibilityLabel="Loading dashboard" style={s.message} color={COLORS.cyan} />
      ) : (
        <>
          <View style={s.summary}>
            <View style={s.metrics}>
              <View style={s.metric}>
                <Text style={s.value}>{reportCount.toLocaleString()}</Text>
                <Text style={s.caption}>Hazard reports</Text>
              </View>
              <View style={[s.metric, s.divider]}>
                <Text style={[s.value, s.highlight]}>{helpCount.toLocaleString()}</Text>
                <Text style={s.caption}>Help requests</Text>
              </View>
            </View>
            <Text style={s.chartTitle}>Activity by weekday</Text>
            {dated > 0 || !activityCount ? (
              <View style={s.chart}>
                {weekdays.map((day, index) => (
                  <View key={day} style={s.column} accessible accessibilityLabel={day + ", " + daily[index]}>
                    <Text style={s.count}>{daily[index] || ""}</Text>
                    <View style={[s.bar, daily[index] > 0 && {
                      height: 4 + 64 * daily[index] / peak, backgroundColor: COLORS.cyan,
                    }]} />
                    <Text maxFontSizeMultiplier={1.2} style={s.day}>{day}</Text>
                  </View>
                ))}
              </View>
            ) : <Text style={s.caption}>Activity dates unavailable</Text>}
            {activityCount > activities.length && (
              <Text style={s.caption}>Chart based on the latest {activities.length} entries</Text>
            )}
          </View>
          <ActivityCalendar key={period} entries={activities} total={activityCount} />
          {!activityCount && (
            <Text style={s.muted}>{period === "all" ? "No reports or help requests yet." : "No activity in this period. Try a longer range."}</Text>
          )}
          {reportCount > 0 && (
            <View style={s.summary}>
              <Text accessibilityRole="header" style={s.heading}>Hazard severity</Text>
              <View style={s.figure}>
                <Text style={s.number}>{priority.toLocaleString()}</Text>
                <Text style={s.muted}>of {reportCount.toLocaleString()} {reportCount === 1 ? "report" : "reports"} rated high or critical</Text>
              </View>
              <View style={s.strip}>
                {severity.map(item => (
                  <View key={item.label} style={{ flex: item.count, backgroundColor: item.color }} />
                ))}
              </View>
              <View style={s.legend}>
                {severity.map(item => (
                  <View key={item.label} accessible style={s.key}>
                    <View style={[s.dot, { backgroundColor: item.color }]} />
                    <Text style={s.caption}>{item.label} <Text style={s.count}>{item.count}</Text></Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {activities.length > 0 && (
            <View style={s.summary}>
              <Text accessibilityRole="header" style={s.heading}>Submission details</Text>
              {activityCount > activities.length && (
                <Text style={s.caption}>Latest {activities.length} entries</Text>
              )}
              {details.map(item => (
                <View key={item.label} accessible style={s.row}>
                  <View style={s.icon}>
                    <Ionicons name={item.icon} size={18} color="#67E8F9" />
                  </View>
                  <Text style={s.label}>{item.label}</Text>
                  <Text style={s.count}>{item.value}</Text>
                </View>
              ))}
            </View>
          )}
          {total > 0 && <View>
            <Text accessibilityRole="header" style={s.heading}>
              {reportCount && helpCount ? "By category" : reportCount ? "Hazard categories" : "Help categories"}
            </Text>
            {reportCount > 0 && helpCount > 0 && (
            <View style={s.tabs}>
              {(["Report", "Help"] as const).map(value => {
                return (
                  <Pressable key={value} accessibilityRole="tab" accessibilityState={{ selected: value === selected }}
                    onPress={() => setKind(value)} style={[s.tab, value === selected && s.underline]}>
                    <Text style={[s.optionText, value === selected && s.highlight]}>
                      {value === "Report" ? "Hazards" : "Help requests"}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            )}
            {ranked.map(([label, count]) => (
              <View key={label} accessible accessibilityLabel={label + ", " + count + " of " + total} style={s.category}>
                <View style={s.row}>
                  <Text style={s.label}>{label}</Text>
                  <Text style={s.count}>{count.toLocaleString()}</Text>
                </View>
                <View style={s.track}>
                  <View style={[s.fill, { width: `${100 * count / total}%` }]} />
                </View>
              </View>
            ))}
          </View>}
        </>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#0B1120" },
  content: { width: "100%", maxWidth: 680, alignSelf: "center", padding: 16, paddingBottom: 44, gap: 16 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  title: { flex: 1, fontSize: 28, fontWeight: "700", color: COLORS.white },
  periods: { flexDirection: "row", backgroundColor: COLORS.surface, padding: 4, borderRadius: 16 },
  option: { flex: 1, minHeight: 44, justifyContent: "center", borderRadius: 12, padding: 4 },
  active: { backgroundColor: "#133950" },
  optionText: { color: COLORS.textSecondary, fontSize: 14, fontWeight: "600", textAlign: "center" },
  highlight: { color: "#67E8F9", fontWeight: "700" },
  message: { paddingVertical: 56, alignItems: "center", gap: 12 },
  heading: { color: COLORS.white, fontSize: 18, fontWeight: "600" },
  summary: { padding: 20, backgroundColor: COLORS.surface, borderRadius: 22, gap: 16 },
  metrics: { flexDirection: "row", paddingBottom: 18, borderBottomWidth: 1, borderColor: COLORS.border },
  metric: { flex: 1, gap: 4, paddingRight: 6 },
  divider: { borderLeftWidth: 1, borderColor: COLORS.border, paddingLeft: 18 },
  value: { fontSize: 34, fontWeight: "700", color: COLORS.white },
  chartTitle: { fontSize: 15, fontWeight: "600", color: COLORS.white },
  chart: { flexDirection: "row", alignItems: "flex-end" },
  column: { flex: 1, alignItems: "center", gap: 8 },
  bar: { height: 4, width: "54%", maxWidth: 32, borderRadius: 6, backgroundColor: COLORS.border },
  day: { fontSize: 11, color: COLORS.textSecondary },
  figure: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 14 },
  number: { color: COLORS.white, fontSize: 48, fontWeight: "600", flexShrink: 1 },
  muted: { color: COLORS.textSecondary, fontSize: 15, flexGrow: 1, flexShrink: 1, minWidth: "50%" },
  strip: { flexDirection: "row", height: 12, gap: 3, overflow: "hidden", borderRadius: 6 },
  legend: { flexDirection: "row", flexWrap: "wrap", columnGap: 18, rowGap: 10 },
  key: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 },
  dot: { height: 8, width: 8, borderRadius: 4 },
  caption: { fontSize: 13, color: COLORS.textSecondary, flexShrink: 1 },
  count: { color: COLORS.white, fontWeight: "600", fontVariant: ["tabular-nums"] },
  tabs: { flexDirection: "row", flexWrap: "wrap", gap: 22, marginTop: 6, borderBottomWidth: 1, borderColor: COLORS.border },
  tab: { minHeight: 46, justifyContent: "center", borderBottomWidth: 2, borderColor: "transparent", flexShrink: 1 },
  underline: { borderColor: COLORS.cyan },
  category: { marginTop: 20, gap: 9 },
  icon: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: "#133950" },
  label: { flex: 1, color: COLORS.white, fontSize: 15 },
  track: { height: 5, borderRadius: 3, backgroundColor: COLORS.surfaceLight },
  fill: { height: 5, borderRadius: 3, backgroundColor: COLORS.cyan },
});

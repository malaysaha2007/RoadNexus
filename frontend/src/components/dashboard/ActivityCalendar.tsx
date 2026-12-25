import { themedStyles, useColors } from "@/services/appTheme";
import { useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { useActivity } from "@/services/activity";

type Entries = ReturnType<typeof useActivity>["activities"];
const weekdays = ["M", "T", "W", "T", "F", "S", "S"];
const slots = [
  ["Night", "00–06", "#A78BFA"],
  ["Morning", "06–12", "#FBBF24"],
  ["Afternoon", "12–18", "#38BDF8"],
  ["Evening", "18–24", "#2DD4BF"],
];

export default function ActivityCalendar({ entries, total }: { entries: Entries; total: number }) {
  const COLORS = useColors();
  const s = useStyles();
  const [selection, select] = useState<number>();
  const [today] = useState(() => Date.now());
  const days = new Map<number, { reports: number; help: number }>();
  const hours = [0, 0, 0, 0];
  for (const entry of entries) {
    const date = new Date(entry.occurredAt);
    if (!Number.isFinite(date.getTime())) continue;
    hours[Math.floor(date.getHours() / 6)]++;
    const key = date.setHours(0, 0, 0, 0);
    const counts = days.get(key) ?? { reports: 0, help: 0 };
    if (entry.kind === "report") counts.reports++;
    else counts.help++;
    days.set(key, counts);
  }

  // Only offer months with entries in this filtered history.
  const dates = [...days.keys()].sort((a, b) => b - a);
  const months = new Map<number, number>();
  for (const stamp of dates) {
    const date = new Date(stamp);
    const month = date.setDate(1);
    if (!months.has(month)) months.set(month, stamp);
  }
  const selected = selection !== undefined && days.has(selection) ? selection : dates[0];
  const date = new Date(selected ?? today);
  const year = date.getFullYear();
  const month = date.getMonth();
  const first = new Date(year, month, 1);
  const index = [...months.keys()].indexOf(first.getTime());
  const targets = [...months.values()];
  const offset = (first.getDay() + 6) % 7;
  const length = new Date(year, month + 1, 0).getDate();
  const detail = days.get(selected);
  const peak = Math.max(1, ...hours);

  return (
    <View style={s.panel}>
      <Text accessibilityRole="header" style={s.heading}>Activity calendar</Text>
      {total > entries.length && <Text style={s.note}>Calendar and times cover the latest {entries.length} entries.</Text>}
      <View style={s.row}>
        <Text style={s.month}>{first.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</Text>
        {months.size > 1 && ([1, -1] as const).map(step => {
          const target = targets[index + step];
          return (
            <Pressable key={step} accessibilityRole="button" disabled={target === undefined}
              accessibilityLabel={step === 1 ? "Previous active month" : "Next active month"}
              style={s.arrow} onPress={() => select(target)}>
              <Ionicons name={step === 1 ? "chevron-back" : "chevron-forward"} size={20}
                color={target === undefined ? COLORS.border : COLORS.text} />
            </Pressable>
          );
        })}
      </View>
      <View style={s.row}>
        {weekdays.map((label, i) => <Text key={i} style={s.week}>{label}</Text>)}
      </View>
      {Array.from({ length: Math.ceil((length + offset) / 7) }, (_, week) => (
        <View key={week} style={s.row}>
          {weekdays.map((_, column) => {
            const day = week * 7 + column - offset + 1;
            const current = new Date(year, month, day);
            const stamp = current.getTime();
            if (day < 1 || day > length) return <View key={column} style={s.cell} />;
            const active = days.has(stamp);
            const chosen = selected === stamp;
            return (
              <Pressable key={column} style={s.cell} disabled={!active} accessible={active}
                accessibilityRole="button" accessibilityState={{ selected: chosen }}
                accessibilityLabel={current.toDateString()} onPress={() => select(stamp)}>
                <Text maxFontSizeMultiplier={1.3} style={[s.date, active && s.active, chosen && s.chosen]}>{day}</Text>
              </Pressable>
            );
          })}
        </View>
      ))}
      <View accessibilityLiveRegion="polite" style={s.detail}>
        {detail ? <>
          <Text style={s.strong}>{date.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}</Text>
          <Text style={s.note}>Hazards {detail.reports}   ·   Help {detail.help}</Text>
        </> : <Text style={s.note}>No dated entries in this period</Text>}
      </View>
      {dates.length > 0 && <>
        <Text accessibilityRole="header" style={s.heading}>Time of day</Text>
        <Text style={s.note}>All entries shown in the calendar · Local time</Text>
        {slots.map(([name, range, color], i) => (
          <View key={name} accessible accessibilityLabel={name + ", " + hours[i]} style={s.slot}>
            <Text style={s.name}>{name}</Text>
            <Text style={s.note}>{range}</Text>
            <View style={s.track}>
              <View style={{ height: 6, backgroundColor: color, width: `${100 * hours[i] / peak}%` }} />
            </View>
            <Text style={s.strong}>{hours[i]}</Text>
          </View>
        ))}
      </>}
    </View>
  );
}

const useStyles = themedStyles(COLORS => StyleSheet.create({
  panel: { backgroundColor: COLORS.surface, borderRadius: 22, paddingHorizontal: 14, paddingVertical: 18 },
  heading: { color: COLORS.text, fontSize: 18, fontWeight: "600", marginHorizontal: 4, marginBottom: 8 },
  row: { flexDirection: "row", alignItems: "center" },
  month: { flex: 1, color: COLORS.cyan, fontWeight: "600", fontSize: 15, paddingVertical: 10, paddingLeft: 4 },
  arrow: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  week: { flex: 1, textAlign: "center", color: COLORS.textSecondary, fontSize: 12, paddingVertical: 8 },
  cell: { flex: 1, minHeight: 42, alignItems: "center", justifyContent: "center" },
  date: { color: COLORS.textSecondary, fontSize: 14, textAlign: "center", width: "94%", maxWidth: 40, paddingVertical: 8, borderRadius: 12, overflow: "hidden" },
  active: { color: COLORS.cyan, backgroundColor: COLORS.tint, fontWeight: "700" },
  chosen: { color: COLORS.background, backgroundColor: COLORS.cyan },
  detail: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "space-between", backgroundColor: COLORS.surfaceLight, padding: 14, borderRadius: 14, marginTop: 12, marginBottom: 20 },
  strong: { color: COLORS.text, fontSize: 14, fontWeight: "700" },
  note: { fontSize: 13, color: COLORS.textSecondary, marginHorizontal: 4 },
  slot: { flexDirection: "row", alignItems: "center", gap: 6, marginHorizontal: 4, marginTop: 16 },
  name: { width: "30%", color: COLORS.text, fontSize: 13, flexShrink: 1 },
  track: { flex: 1, borderRadius: 4, overflow: "hidden", backgroundColor: COLORS.border, marginHorizontal: 4 },
}));

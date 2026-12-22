import { useState } from "react";
import RoadAssistant from "@/components/dashboard/RoadAssistant";
import ActivityCalendar from "@/components/dashboard/ActivityCalendar";
import { Ionicons } from "@expo/vector-icons";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";

import { COLORS } from "@/constants/colors";
import { ratings, useActivity } from "@/services/activity";
import { useRecord } from "@/services/api";
import { useInbox } from "@/services/inbox";

type PrototypeRegistration = {
  prototype_id: string;
  created_at: string;
};

const PERIODS = [
  { label: "7 days", value: "7" },
  { label: "30 days", value: "30" },
  { label: "All time", value: "all" },
] as const;

const severityColors = {
  ...ratings,
  Unrated: COLORS.textSecondary,
};

function formatActivityDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleString();
}

export default function DashboardScreen() {
  const [period, setPeriod] = useState<"7" | "30" | "all">("all");
  const [kind, setKind] = useState<"Report" | "Help">("Report");

  const {
    activities,
    counts,
    reportCount,
    helpCount,
    isLoading,
    loadError,
    retry: retryActivity,
  } = useActivity(period);

  const prototypes = useRecord<PrototypeRegistration[]>("/prototypes");
  const inbox = useInbox();

  const activityCount = reportCount + helpCount;

  const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const daily = weekdays.map(() => 0);
  const activeDates = new Set<string>();
  let dated = 0;

  for (const activity of activities) {
    const date = new Date(activity.occurredAt);
    const day = date.getDay();

    if (Number.isNaN(date.getTime())) continue;

    activeDates.add(date.toDateString());
    daily[(day + 6) % 7]++;
    dated++;
  }

  const peak = Math.max(1, ...daily);

  const details = [
    {
      icon: "calendar-outline",
      label: "Active days",
      value: dated ? activeDates.size : "—",
    },
    {
      icon: "location-outline",
      label: "With location",
      value: `${activities.filter(a => a.hasLocation).length} of ${activities.length}`,
    },
    {
      icon: "attach-outline",
      label: "With attachments",
      value: `${activities.filter(a => a.files > 0).length} of ${activities.length}`,
    },
  ] as const;

  const severity = Object.entries(severityColors)
    .map(([label, color]) => ({
      label,
      color,
      count: counts.reduce(
        (sum, row) =>
          row.kind === "Report" &&
          (row.severity ?? "Unrated") === label
            ? sum + row.total
            : sum,
        0
      ),
    }))
    .filter(item => item.count > 0);

  const priority = severity.reduce(
    (sum, item) =>
      item.label === "High" || item.label === "Critical"
        ? sum + item.count
        : sum,
    0
  );

  const selected = !reportCount
    ? "Help"
    : !helpCount
      ? "Report"
      : kind;

  const total = selected === "Report" ? reportCount : helpCount;
  const groups = new Map<string, number>();

  for (const row of counts) {
    if (row.kind === selected) {
      groups.set(row.title, (groups.get(row.title) ?? 0) + row.total);
    }
  }

  const ranked = Array.from(groups).sort((a, b) => b[1] - a[1]);
  const latestEntries = activities.slice(0, 6);

  const registeredCount = prototypes.data?.length;

  function refreshAll() {
    retryActivity();
    prototypes.retry();
    void inbox.refresh();
  }

  return (
    <ScrollView
      style={s.screen}
      contentContainerStyle={s.content}
      showsVerticalScrollIndicator={false}
    >
      <StatusBar style="light" />

      <RoadAssistant />

      <View style={s.row}>
        <Text accessibilityRole="header" style={s.title}>
          My activity
        </Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Refresh dashboard data"
          onPress={refreshAll}
          style={({ pressed }) => [
            s.refreshButton,
            pressed && s.pressed,
          ]}
        >
          <Ionicons name="refresh-outline" size={20} color={COLORS.cyan} />
        </Pressable>
      </View>

      <View style={s.periods}>
        {PERIODS.map(option => (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected: period === option.value }}
            onPress={() => setPeriod(option.value)}
            style={[
              s.option,
              period === option.value && s.active,
            ]}
          >
            <Text
              style={[
                s.optionText,
                period === option.value && s.highlight,
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {loadError ? (
        <View style={s.message}>
          <Text style={s.heading}>Could not load your dashboard</Text>
          <Text style={s.caption}>Retrying automatically...</Text>
          <Pressable onPress={refreshAll} style={s.retryButton}>
            <Text style={s.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : isLoading ? (
        <ActivityIndicator
          accessibilityLabel="Loading dashboard"
          style={s.message}
          color={COLORS.cyan}
        />
      ) : (
        <>
          <View style={s.summary}>
            <View style={s.metrics}>
              <View style={s.metric}>
                <Text style={s.value}>
                  {reportCount.toLocaleString()}
                </Text>
                <Text style={s.caption}>Hazard reports</Text>
              </View>

              <View style={[s.metric, s.divider]}>
                <Text style={[s.value, s.highlight]}>
                  {helpCount.toLocaleString()}
                </Text>
                <Text style={s.caption}>Help requests</Text>
              </View>
            </View>

            <Text style={s.chartTitle}>Activity by weekday</Text>

            {dated > 0 || !activityCount ? (
              <View style={s.chart}>
                {weekdays.map((day, index) => (
                  <View
                    key={day}
                    style={s.column}
                    accessible
                    accessibilityLabel={`${day}, ${daily[index]}`}
                  >
                    <Text style={s.count}>
                      {daily[index] || ""}
                    </Text>

                    <View
                      style={[
                        s.bar,
                        daily[index] > 0 && {
                          height: 4 + (64 * daily[index]) / peak,
                          backgroundColor: COLORS.cyan,
                        },
                      ]}
                    />

                    <Text maxFontSizeMultiplier={1.2} style={s.day}>
                      {day}
                    </Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={s.caption}>Activity dates unavailable</Text>
            )}

            {activityCount > activities.length && (
              <Text style={s.caption}>
                Chart based on the latest {activities.length} entries
              </Text>
            )}
          </View>

          <ActivityCalendar
            key={period}
            entries={activities}
            total={activityCount}
          />

          {!activityCount && (
            <Text style={s.muted}>
              {period === "all"
                ? "No reports or help requests yet."
                : "No activity in this period. Try a longer range."}
            </Text>
          )}

          {reportCount > 0 && (
            <View style={s.summary}>
              <Text accessibilityRole="header" style={s.heading}>
                Hazard severity
              </Text>

              <View style={s.figure}>
                <Text style={s.number}>
                  {priority.toLocaleString()}
                </Text>
                <Text style={s.muted}>
                  of {reportCount.toLocaleString()}{" "}
                  {reportCount === 1 ? "report" : "reports"} rated high
                  or critical
                </Text>
              </View>

              <View style={s.strip}>
                {severity.map(item => (
                  <View
                    key={item.label}
                    style={{
                      flex: item.count,
                      backgroundColor: item.color,
                    }}
                  />
                ))}
              </View>

              <View style={s.legend}>
                {severity.map(item => (
                  <View key={item.label} accessible style={s.key}>
                    <View
                      style={[
                        s.dot,
                        { backgroundColor: item.color },
                      ]}
                    />
                    <Text style={s.caption}>
                      {item.label}{" "}
                      <Text style={s.count}>{item.count}</Text>
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {activities.length > 0 && (
            <View style={s.summary}>
              <Text accessibilityRole="header" style={s.heading}>
                Submission details
              </Text>

              {activityCount > activities.length && (
                <Text style={s.caption}>
                  Latest {activities.length} entries
                </Text>
              )}

              {details.map(item => (
                <View key={item.label} accessible style={s.row}>
                  <View style={s.icon}>
                    <Ionicons
                      name={item.icon}
                      size={18}
                      color={COLORS.cyan}
                    />
                  </View>
                  <Text style={s.label}>{item.label}</Text>
                  <Text style={s.count}>{item.value}</Text>
                </View>
              ))}
            </View>
          )}

          {total > 0 && (
            <View style={s.summary}>
              <Text accessibilityRole="header" style={s.heading}>
                {reportCount && helpCount
                  ? "By category"
                  : reportCount
                    ? "Hazard categories"
                    : "Help categories"}
              </Text>

              {reportCount > 0 && helpCount > 0 && (
                <View style={s.tabs}>
                  {(["Report", "Help"] as const).map(value => (
                    <Pressable
                      key={value}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: value === selected }}
                      onPress={() => setKind(value)}
                      style={[
                        s.tab,
                        value === selected && s.underline,
                      ]}
                    >
                      <Text
                        style={[
                          s.optionText,
                          value === selected && s.highlight,
                        ]}
                      >
                        {value === "Report" ? "Hazards" : "Help requests"}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}

              {ranked.map(([label, count]) => (
                <View
                  key={label}
                  accessible
                  accessibilityLabel={`${label}, ${count} of ${total}`}
                  style={s.category}
                >
                  <View style={s.row}>
                    <Text style={s.label}>{label}</Text>
                    <Text style={s.count}>{count.toLocaleString()}</Text>
                  </View>

                  <View style={s.track}>
                    <View
                      style={[
                        s.fill,
                        { width: `${(100 * count) / total}%` },
                      ]}
                    />
                  </View>
                </View>
              ))}
            </View>
          )}

          {latestEntries.length > 0 && (
            <View style={s.summary}>
              <Text accessibilityRole="header" style={s.heading}>
                Recent account activity
              </Text>

              {activityCount > latestEntries.length && (
                <Text style={s.caption}>
                  Showing {latestEntries.length} of {activityCount} records
                </Text>
              )}

              {latestEntries.map((activity, index) => (
                <View
                  key={activity.id}
                  style={[
                    s.activityRow,
                    index > 0 && s.rowDivider,
                  ]}
                >
                  <View style={s.activityIcon}>
                    <Ionicons
                      name={activity.icon}
                      size={18}
                      color={activity.badgeColor}
                    />
                  </View>

                  <View style={s.activityCopy}>
                    <View style={s.activityTitleRow}>
                      <Text
                        style={s.activityTitle}
                        numberOfLines={1}
                      >
                        {activity.title || "Untitled activity"}
                      </Text>

                      <Text style={s.activityKind}>
                        {activity.kind === "report" ? "Hazard" : "Help"}
                      </Text>
                    </View>

                    <Text
                      style={s.activityDescription}
                      numberOfLines={2}
                    >
                      {activity.subtitle}
                    </Text>

                    <Text style={s.activityMeta}>
                      {formatActivityDate(activity.occurredAt)}
                    </Text>

                    <Text style={s.activityMeta}>
                      {activity.location}
                      {activity.files > 0
                        ? ` · ${activity.files} file${activity.files === 1 ? "" : "s"}`
                        : ""}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </>
      )}

      <View style={s.section}>
        <Text accessibilityRole="header" style={s.heading}>
          Nearby road alerts
        </Text>
        <Text style={s.sectionSubtitle}>
          Shared reports matched against your current location
        </Text>

        <View style={s.summary}>
          {!inbox.enabled ? (
            <View style={s.inlineStatus}>
              <Ionicons
                name="notifications-off-outline"
                size={20}
                color={COLORS.textSecondary}
              />
              <Text style={s.panelSubtext}>
                Nearby alerts are disabled. Enable hazard alerts in Settings
                to receive nearby report matches.
              </Text>
            </View>
          ) : inbox.offline ? (
            <View style={s.inlineStatus}>
              <Ionicons
                name="cloud-offline-outline"
                size={20}
                color={COLORS.orange}
              />
              <View style={s.nearbyText}>
                <Text style={s.panelTitle}>Hazard feed unavailable</Text>
                <Text style={s.panelSubtext}>
                  The latest nearby alert sync could not be completed.
                </Text>
              </View>
              <Pressable
                onPress={() => void inbox.refresh()}
                accessibilityRole="button"
                accessibilityLabel="Retry nearby alert sync"
              >
                <Ionicons
                  name="refresh-outline"
                  size={19}
                  color={COLORS.cyan}
                />
              </Pressable>
            </View>
          ) : !inbox.checked ? (
            <View style={s.inlineStatus}>
              <Ionicons
                name="time-outline"
                size={20}
                color={COLORS.cyan}
              />
              <View style={s.nearbyText}>
                <Text style={s.panelTitle}>Checking nearby reports</Text>
                <Text style={s.panelSubtext}>
                  Waiting for the first location-based sync.
                </Text>
              </View>
            </View>
          ) : inbox.nearby.length === 0 ? (
            <View style={s.inlineStatus}>
              <Ionicons
                name="information-circle-outline"
                size={21}
                color={COLORS.cyan}
              />
              <View style={s.nearbyText}>
                <Text style={s.panelTitle}>
                  No nearby reports returned
                </Text>
                <Text style={s.panelSubtext}>
                  No active shared reports were returned within 500 m at
                  the latest sync. This does not confirm that the road is
                  clear.
                </Text>
              </View>
            </View>
          ) : (
            inbox.nearby.slice(0, 4).map((event, index) => (
              <View
                key={`${event.title}-${index}`}
                style={[
                  s.nearbyRow,
                  index > 0 && s.rowDivider,
                ]}
              >
                <View style={s.nearbyIcon}>
                  <Ionicons
                    name="warning-outline"
                    size={18}
                    color={
                      event.status === "Verified"
                        ? COLORS.red
                        : COLORS.orange
                    }
                  />
                </View>

                <View style={s.nearbyText}>
                  <Text style={s.panelTitle}>{event.title}</Text>
                  <Text style={s.panelSubtext}>
                    {event.metres < 1000
                      ? `${Math.round(event.metres)} m away`
                      : `${(event.metres / 1000).toFixed(1)} km away`}
                  </Text>
                </View>

                <View
                  style={[
                    s.statusPill,
                    event.status === "Verified"
                      ? s.verifiedPill
                      : s.unverifiedPill,
                  ]}
                >
                  <Text
                    style={[
                      s.statusPillText,
                      {
                        color:
                          event.status === "Verified"
                            ? COLORS.red
                            : COLORS.orange,
                      },
                    ]}
                  >
                    {event.status}
                  </Text>
                </View>
              </View>
            ))
          )}

          <View style={s.feedFootnote}>
            <Ionicons
              name="information-circle-outline"
              size={14}
              color={COLORS.cyan}
            />
            <Text style={s.feedFootnoteText}>
              Nearby matching uses the current GPS position. It is not
              a live vehicle-to-vehicle connection.
            </Text>
          </View>
        </View>
      </View>

      <View style={s.section}>
        <Text accessibilityRole="header" style={s.heading}>
          Device and location status
        </Text>
        <Text style={s.sectionSubtitle}>
          Status reported by the connected services
        </Text>

        <View style={s.summary}>
          <View style={s.statusLine}>
            <View style={s.statusLineIcon}>
              <Ionicons
                name="navigate-outline"
                size={18}
                color={COLORS.cyan}
              />
            </View>

            <View style={s.statusLineCopy}>
              <Text style={s.statusLineTitle}>GPS location</Text>
              <Text style={s.statusLineHint}>
                {inbox.accuracy === null
                  ? "Location accuracy not available"
                  : `Reported accuracy: ${Math.round(inbox.accuracy)} m`}
              </Text>
            </View>

            <Text
              style={[
                s.statusValue,
                {
                  color: inbox.ready ? COLORS.green : COLORS.orange,
                },
              ]}
            >
              {inbox.ready ? "Ready" : "Waiting"}
            </Text>
          </View>

          <View style={s.statusDivider} />

          <View style={s.statusLine}>
            <View style={s.statusLineIcon}>
              <Ionicons
                name="hardware-chip-outline"
                size={18}
                color={COLORS.cyan}
              />
            </View>

            <View style={s.statusLineCopy}>
              <Text style={s.statusLineTitle}>
                Registered prototypes
              </Text>
              <Text style={s.statusLineHint}>
                Pairing records, not a live device heartbeat
              </Text>
            </View>

            <Text style={s.statusValue}>
              {registeredCount !== undefined
                ? registeredCount
                : prototypes.error
                  ? "Unavailable"
                  : "Loading"}
            </Text>
          </View>

          <View style={s.statusDivider} />

          <View style={s.statusLine}>
            <View style={s.statusLineIcon}>
              <Ionicons
                name="radio-outline"
                size={18}
                color={COLORS.cyan}
              />
            </View>

            <View style={s.statusLineCopy}>
              <Text style={s.statusLineTitle}>V2V communication</Text>
              <Text style={s.statusLineHint}>
                No active vehicle-to-vehicle session is reported by this API
              </Text>
            </View>

            <Text
              style={[
                s.statusValue,
                { color: COLORS.orange },
              ]}
            >
              Not reported
            </Text>
          </View>

          {prototypes.error && (
            <Text style={s.smallWarning}>
              Prototype registrations could not be loaded.
            </Text>
          )}
        </View>
      </View>

      <Text style={s.footerNote}>
        Dashboard figures are calculated from your account activity and
        the latest nearby-alert sync. Trip distance and driving time
        are not provided by the current backend.
      </Text>

      <Text style={s.footerBrand}>
        ROADNEXUS · CONNECTED ROAD SAFETY
      </Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#0B1120",
  },
  content: {
    width: "100%",
    maxWidth: 680,
    alignSelf: "center",
    padding: 16,
    paddingBottom: 44,
    gap: 16,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  title: {
    flex: 1,
    fontSize: 28,
    fontWeight: "700",
    color: COLORS.white,
  },
  refreshButton: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    backgroundColor: COLORS.surface,
  },
  pressed: {
    opacity: 0.7,
  },
  periods: {
    flexDirection: "row",
    backgroundColor: COLORS.surface,
    padding: 4,
    borderRadius: 16,
  },
  option: {
    flex: 1,
    minHeight: 44,
    justifyContent: "center",
    borderRadius: 12,
    padding: 4,
  },
  active: {
    backgroundColor: "#133950",
  },
  optionText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
  },
  highlight: {
    color: "#67E8F9",
    fontWeight: "700",
  },
  message: {
    paddingVertical: 56,
    alignItems: "center",
    gap: 12,
  },
  heading: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: "600",
  },
  summary: {
    padding: 20,
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    gap: 16,
  },
  metrics: {
    flexDirection: "row",
    paddingBottom: 18,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
  },
  metric: {
    flex: 1,
    gap: 4,
    paddingRight: 6,
  },
  divider: {
    borderLeftWidth: 1,
    borderColor: COLORS.border,
    paddingLeft: 18,
  },
  value: {
    fontSize: 34,
    fontWeight: "700",
    color: COLORS.white,
  },
  chartTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: COLORS.white,
  },
  chart: {
    flexDirection: "row",
    alignItems: "flex-end",
  },
  column: {
    flex: 1,
    alignItems: "center",
    gap: 8,
  },
  bar: {
    height: 4,
    width: "54%",
    maxWidth: 32,
    borderRadius: 6,
    backgroundColor: COLORS.border,
  },
  day: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  figure: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 14,
  },
  number: {
    color: COLORS.white,
    fontSize: 48,
    fontWeight: "600",
    flexShrink: 1,
  },
  muted: {
    color: COLORS.textSecondary,
    fontSize: 15,
    flexGrow: 1,
    flexShrink: 1,
    minWidth: "50%",
  },
  strip: {
    flexDirection: "row",
    height: 12,
    gap: 3,
    overflow: "hidden",
    borderRadius: 6,
  },
  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 18,
    rowGap: 10,
  },
  key: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 1,
  },
  dot: {
    height: 8,
    width: 8,
    borderRadius: 4,
  },
  caption: {
    fontSize: 13,
    color: COLORS.textSecondary,
    flexShrink: 1,
  },
  count: {
    color: COLORS.white,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  tabs: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 22,
    marginTop: 6,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
  },
  tab: {
    minHeight: 46,
    justifyContent: "center",
    borderBottomWidth: 2,
    borderColor: "transparent",
    flexShrink: 1,
  },
  underline: {
    borderColor: COLORS.cyan,
  },
  category: {
    marginTop: 20,
    gap: 9,
  },
  icon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#133950",
  },
  label: {
    flex: 1,
    color: COLORS.white,
    fontSize: 15,
  },
  track: {
    height: 5,
    borderRadius: 3,
    backgroundColor: COLORS.surfaceLight,
  },
  fill: {
    height: 5,
    borderRadius: 3,
    backgroundColor: COLORS.cyan,
  },
  section: {
    gap: 7,
  },
  sectionSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginBottom: 5,
  },
  inlineStatus: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 5,
  },
  panelTitle: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "800",
  },
  panelSubtext: {
    color: COLORS.textSecondary,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 4,
    flexShrink: 1,
  },
  nearbyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
  },
  nearbyIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: COLORS.surfaceLight,
    alignItems: "center",
    justifyContent: "center",
  },
  nearbyText: {
    flex: 1,
    minWidth: 0,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  verifiedPill: {
    backgroundColor: "#3c1f2c",
  },
  unverifiedPill: {
    backgroundColor: "#3a2c1b",
  },
  statusPillText: {
    fontSize: 8,
    fontWeight: "800",
  },
  feedFootnote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 7,
    backgroundColor: COLORS.surfaceLight,
    borderRadius: 10,
    padding: 9,
    marginTop: 5,
  },
  feedFootnoteText: {
    flex: 1,
    color: COLORS.textSecondary,
    fontSize: 9,
    lineHeight: 13,
  },
  statusLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 9,
  },
  statusLineIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceLight,
    alignItems: "center",
    justifyContent: "center",
  },
  statusLineCopy: {
    flex: 1,
  },
  statusLineTitle: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: "800",
  },
  statusLineHint: {
    color: COLORS.textSecondary,
    fontSize: 9,
    lineHeight: 13,
    marginTop: 3,
  },
  statusValue: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: "800",
    textAlign: "right",
    maxWidth: 90,
  },
  statusDivider: {
    height: 1,
    backgroundColor: COLORS.border,
  },
  smallWarning: {
    color: COLORS.orange,
    fontSize: 10,
    marginTop: 5,
  },
  activityRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingVertical: 11,
  },
  rowDivider: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  activityIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: COLORS.surfaceLight,
    alignItems: "center",
    justifyContent: "center",
  },
  activityCopy: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  activityTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  activityTitle: {
    flex: 1,
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "700",
  },
  activityKind: {
    color: COLORS.cyan,
    fontSize: 9,
    fontWeight: "800",
  },
  activityDescription: {
    color: COLORS.textSecondary,
    fontSize: 10,
    lineHeight: 15,
  },
  activityMeta: {
    color: COLORS.textSecondary,
    fontSize: 9,
  },
  retryButton: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: COLORS.primaryDark,
  },
  retryText: {
    color: COLORS.cyan,
    fontSize: 11,
    fontWeight: "800",
  },
  footerNote: {
    color: COLORS.textSecondary,
    fontSize: 10,
    lineHeight: 15,
    paddingHorizontal: 3,
  },
  footerBrand: {
    color: COLORS.textSecondary,
    fontSize: 9,
    fontWeight: "800",
    textAlign: "center",
    letterSpacing: 1,
    paddingVertical: 8,
  },
});

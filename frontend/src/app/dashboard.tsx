import { useCallback, useMemo, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { COLORS } from "../constants/colors";
import { getDemoHelpRequests } from "../services/demoHelpStorage";
import { getDemoReports } from "../services/demoReportStorage";
import type { DemoHelpRequest } from "../types/demoHelpRequest";
import type { DemoReport, DemoReportSeverity } from "../types/demoReport";

type Period = "7 days" | "30 days" | "All time";

type DashboardActivity = {
  id: string;
  kind: "report" | "help";
  title: string;
  subtitle: string;
  location: string;
  occurredAt: string;
  badge: string;
  badgeColor: string;
  icon: keyof typeof Ionicons.glyphMap;
  route: "/report" | "/help";
};

const SEVERITIES: { label: DemoReportSeverity; color: string }[] = [
  { label: "Low", color: COLORS.green },
  { label: "Moderate", color: COLORS.orange },
  { label: "High", color: "#F97316" },
  { label: "Critical", color: COLORS.red },
];

const HELP_CATEGORIES = [
  "Roadside assistance",
  "Medical assistance",
  "Police / personal safety",
  "Fire / smoke",
  "Other assistance",
] as const;

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString();
}

function isWithinPeriod(value: string, period: Period): boolean {
  if (period === "All time") return true;
  const timestamp = Date.parse(value);
  if (Number.isNaN(timestamp)) return false;
  const days = period === "7 days" ? 7 : 30;
  return timestamp >= Date.now() - days * 24 * 60 * 60 * 1000;
}

function buildActivity(
  reports: DemoReport[],
  requests: DemoHelpRequest[],
): DashboardActivity[] {
  const reportItems: DashboardActivity[] = reports.map((report) => ({
    id: `report-${report.id}`,
    kind: "report",
    title: report.hazard,
    subtitle: "Hazard report",
    location: report.location || "Location not provided",
    occurredAt: report.reportedAt,
    badge: report.severity,
    badgeColor: SEVERITIES.find((item) => item.label === report.severity)?.color ?? COLORS.textSecondary,
    icon: "warning-outline",
    route: "/report",
  }));

  const helpItems: DashboardActivity[] = requests.map((request) => ({
    id: `help-${request.id}`,
    kind: "help",
    title: request.category,
    subtitle: "Assistance request",
    location: request.location || "Location not provided",
    occurredAt: request.requestedAt,
    badge: "LOCAL DEMO",
    badgeColor: COLORS.orange,
    icon: "hand-left-outline",
    route: "/help",
  }));

  return [...reportItems, ...helpItems].sort(
    (first, second) => Date.parse(second.occurredAt) - Date.parse(first.occurredAt),
  );
}

function SectionTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={styles.sectionTitleWrap}>
      <View style={styles.sectionAccent} />
      <View style={styles.sectionTitleText}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
      </View>
    </View>
  );
}

function StatCard({
  label,
  value,
  detail,
  icon,
  iconColor,
}: {
  label: string;
  value: number;
  detail: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconColor: string;
}) {
  return (
    <View style={styles.statCard}>
      <View style={[styles.statIcon, { backgroundColor: `${iconColor}20` }]}>
        <Ionicons name={icon} size={21} color={iconColor} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statDetail}>{detail}</Text>
    </View>
  );
}

function DistributionRow({
  label,
  count,
  total,
  color,
}: {
  label: string;
  count: number;
  total: number;
  color: string;
}) {
  const percentage = total > 0 ? (count / total) * 100 : 0;
  return (
    <View style={styles.distributionRow}>
      <View style={styles.distributionTop}>
        <Text style={styles.distributionLabel}>{label}</Text>
        <Text style={styles.distributionCount}>{count}</Text>
      </View>
      <View style={styles.track}>
        <View
          style={[
            styles.trackFill,
            { width: `${percentage}%`, backgroundColor: color },
          ]}
        />
      </View>
    </View>
  );
}

function StatusItem({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: keyof typeof Ionicons.glyphMap;
}) {
  return (
    <View style={styles.statusItem}>
      <View style={styles.statusIcon}>
        <Ionicons name={icon} size={19} color={COLORS.cyan} />
      </View>
      <Text style={styles.statusLabel}>{label}</Text>
      <View style={styles.statusValueWrap}>
        <View style={styles.offlineDot} />
        <Text style={styles.statusValue}>{value}</Text>
      </View>
    </View>
  );
}

export default function DashboardScreen() {
  const [reports, setReports] = useState<DemoReport[]>([]);
  const [helpRequests, setHelpRequests] = useState<DemoHelpRequest[]>([]);
  const [period, setPeriod] = useState<Period>("All time");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const loadDashboardData = useCallback(async (refresh = false) => {
    if (refresh) setIsRefreshing(true);
    else setIsLoading(true);
    setLoadError(false);

    try {
      const [savedReports, savedHelpRequests] = await Promise.all([
        getDemoReports(),
        getDemoHelpRequests(),
      ]);
      setReports(savedReports);
      setHelpRequests(savedHelpRequests);
    } catch {
      setLoadError(true);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadDashboardData();
    }, [loadDashboardData]),
  );

  const filteredReports = useMemo(
    () => reports.filter((report) => isWithinPeriod(report.reportedAt, period)),
    [reports, period],
  );
  const filteredHelpRequests = useMemo(
    () => helpRequests.filter((request) => isWithinPeriod(request.requestedAt, period)),
    [helpRequests, period],
  );
  const totalActivities = filteredReports.length + filteredHelpRequests.length;
  const highPriorityCount = filteredReports.filter(
    (report) => report.severity === "High" || report.severity === "Critical",
  ).length;

  const severityCounts = useMemo(
    () =>
      SEVERITIES.map((severity) => ({
        ...severity,
        count: filteredReports.filter((report) => report.severity === severity.label).length,
      })),
    [filteredReports],
  );

  const hazardCounts = useMemo(() => {
    const counts = new Map<string, number>();
    filteredReports.forEach((report) => {
      counts.set(report.hazard, (counts.get(report.hazard) ?? 0) + 1);
    });
    return [...counts.entries()]
      .map(([label, count]) => ({ label, count }))
      .sort((first, second) => second.count - first.count)
      .slice(0, 5);
  }, [filteredReports]);

  const helpCounts = useMemo(
    () =>
      HELP_CATEGORIES.map((category) => ({
        label: category,
        count: filteredHelpRequests.filter((request) => request.category === category).length,
      })),
    [filteredHelpRequests],
  );

  const recentActivities = useMemo(
    () => buildActivity(filteredReports, filteredHelpRequests).slice(0, 5),
    [filteredReports, filteredHelpRequests],
  );

  const maxHazardCount = Math.max(0, ...hazardCounts.map((item) => item.count));
  const maxHelpCount = Math.max(0, ...helpCounts.map((item) => item.count));

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View style={styles.header}>
          <View style={styles.headerTextWrap}>
            <Text style={styles.eyebrow}>ROADNEXUS  /  INSIGHTS</Text>
            <Text style={styles.pageTitle}>Safety Dashboard</Text>
            <Text style={styles.pageSubtitle}>
              Your saved reports and assistance activity at a glance.
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Refresh dashboard data"
            onPress={() => void loadDashboardData(true)}
            disabled={isRefreshing || isLoading}
            style={({ pressed }) => [styles.refreshButton, pressed && styles.pressed]}
          >
            {isRefreshing ? (
              <ActivityIndicator size="small" color={COLORS.cyan} />
            ) : (
              <Ionicons name="refresh-outline" size={21} color={COLORS.cyan} />
            )}
          </Pressable>
        </View>

        <View style={styles.demoBanner}>
          <View style={styles.demoBannerHeader}>
            <View style={styles.demoBadge}>
              <View style={styles.demoDot} />
              <Text style={styles.demoBadgeText}>LOCAL DEMO DATA</Text>
            </View>
            <Text style={styles.updatedText}>On this device</Text>
          </View>
          <Text style={styles.demoDescription}>
            Statistics are calculated from locally saved demo reports and help requests. They are not live road-incident or vehicle telemetry data.
          </Text>
        </View>

        <SectionTitle title="ACTIVITY OVERVIEW" subtitle="A summary of your saved activity" />
        <View style={styles.filterRow}>
          {(["7 days", "30 days", "All time"] as Period[]).map((item) => (
            <Pressable
              key={item}
              accessibilityRole="button"
              accessibilityState={{ selected: period === item }}
              onPress={() => setPeriod(item)}
              style={({ pressed }) => [
                styles.filterChip,
                period === item && styles.filterChipActive,
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.filterText, period === item && styles.filterTextActive]}>
                {item}
              </Text>
            </Pressable>
          ))}
        </View>

        {loadError ? (
          <View style={styles.errorCard}>
            <Ionicons name="alert-circle-outline" size={22} color={COLORS.red} />
            <View style={styles.errorTextWrap}>
              <Text style={styles.errorTitle}>Dashboard data unavailable</Text>
              <Text style={styles.errorDescription}>
                Local history could not be read. Check storage and try refreshing.
              </Text>
            </View>
            <Pressable onPress={() => void loadDashboardData(true)} accessibilityRole="button">
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          </View>
        ) : null}

        {isLoading && !loadError ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator color={COLORS.cyan} />
            <Text style={styles.loadingText}>Loading saved activity…</Text>
          </View>
        ) : (
          <View style={styles.statsGrid}>
            <StatCard
              label="Hazard reports"
              value={filteredReports.length}
              detail="Saved locally"
              icon="warning-outline"
              iconColor={COLORS.cyan}
            />
            <StatCard
              label="Help requests"
              value={filteredHelpRequests.length}
              detail="Saved locally"
              icon="hand-left-outline"
              iconColor="#60A5FA"
            />
            <StatCard
              label="High priority"
              value={highPriorityCount}
              detail="High + Critical"
              icon="alert-circle-outline"
              iconColor={COLORS.orange}
            />
            <StatCard
              label="Total activity"
              value={totalActivities}
              detail="Reports + requests"
              icon="analytics-outline"
              iconColor="#A78BFA"
            />
          </View>
        )}

        <SectionTitle title="HAZARD SEVERITY" subtitle="Distribution of saved hazard reports" />
        <View style={styles.panel}>
          {filteredReports.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="bar-chart-outline" size={27} color={COLORS.textSecondary} />
              <Text style={styles.emptyTitle}>No hazard reports in this period</Text>
              <Text style={styles.emptyDescription}>
                Submit a demo hazard report to see severity statistics here.
              </Text>
              <Pressable onPress={() => router.push("/report")} style={styles.inlineAction}>
                <Text style={styles.inlineActionText}>Report a hazard</Text>
                <Ionicons name="arrow-forward" size={15} color={COLORS.cyan} />
              </Pressable>
            </View>
          ) : (
            severityCounts.map((item) => (
              <DistributionRow
                key={item.label}
                label={item.label}
                count={item.count}
                total={filteredReports.length}
                color={item.color}
              />
            ))
          )}
        </View>

        <SectionTitle title="TOP HAZARD TYPES" subtitle="Most frequently submitted categories" />
        <View style={styles.panel}>
          {hazardCounts.length === 0 ? (
            <Text style={styles.emptyInlineText}>Hazard category data will appear after a report is saved.</Text>
          ) : (
            hazardCounts.map((item) => (
              <DistributionRow
                key={item.label}
                label={item.label}
                count={item.count}
                total={maxHazardCount}
                color={COLORS.cyan}
              />
            ))
          )}
        </View>

        <SectionTitle title="ASSISTANCE BREAKDOWN" subtitle="Types of locally saved help requests" />
        <View style={styles.panel}>
          {filteredHelpRequests.length === 0 ? (
            <View style={styles.emptyStateCompact}>
              <Ionicons name="hand-left-outline" size={24} color={COLORS.textSecondary} />
              <Text style={styles.emptyInlineText}>No assistance requests in this period.</Text>
              <Pressable onPress={() => router.push("/help")} style={styles.inlineAction}>
                <Text style={styles.inlineActionText}>Request help</Text>
                <Ionicons name="arrow-forward" size={15} color={COLORS.cyan} />
              </Pressable>
            </View>
          ) : (
            helpCounts
              .filter((item) => item.count > 0)
              .map((item) => (
                <DistributionRow
                  key={item.label}
                  label={item.label}
                  count={item.count}
                  total={maxHelpCount}
                  color="#60A5FA"
                />
              ))
          )}
        </View>

        <SectionTitle title="SYSTEM CONNECTIVITY" subtitle="Current prototype integration status" />
        <View style={styles.panel}>
          <View style={styles.connectivityHeader}>
            <Text style={styles.panelTitle}>RoadNexus system status</Text>
            <View style={styles.offlineBadge}>
              <View style={styles.offlineDot} />
              <Text style={styles.offlineBadgeText}>PREVIEW</Text>
            </View>
          </View>
          <StatusItem label="Vehicle device" value="Not linked" icon="car-outline" />
          <StatusItem label="GPS location" value="Unavailable" icon="navigate-outline" />
          <StatusItem label="V2V network" value="Offline" icon="git-network-outline" />
          <Text style={styles.connectivityNote}>
            Live hardware telemetry, GPS and vehicle-to-vehicle communication are not connected in this prototype.
          </Text>
        </View>

        <SectionTitle title="RECENT ACTIVITY" subtitle="Latest saved reports and assistance requests" />
        <View style={styles.panel}>
          {recentActivities.length === 0 ? (
            <View style={styles.emptyStateCompact}>
              <Ionicons name="time-outline" size={25} color={COLORS.textSecondary} />
              <Text style={styles.emptyTitle}>Nothing saved yet</Text>
              <Text style={styles.emptyDescription}>
                Your local report and assistance history will appear here.
              </Text>
            </View>
          ) : (
            recentActivities.map((activity) => (
              <Pressable
                key={activity.id}
                accessibilityRole="button"
                onPress={() => router.push(activity.route)}
                style={({ pressed }) => [styles.activityRow, pressed && styles.pressed]}
              >
                <View style={styles.activityIcon}>
                  <Ionicons name={activity.icon} size={18} color={COLORS.cyan} />
                </View>
                <View style={styles.activityDetails}>
                  <Text style={styles.activityTitle} numberOfLines={1}>{activity.title}</Text>
                  <Text style={styles.activitySubtitle}>{activity.subtitle}</Text>
                  <Text style={styles.activityMeta} numberOfLines={1}>{activity.location}</Text>
                  <Text style={styles.activityMeta}>{formatDate(activity.occurredAt)}</Text>
                </View>
                <View style={[styles.activityBadge, { borderColor: `${activity.badgeColor}66` }]}>
                  <View style={[styles.badgeDot, { backgroundColor: activity.badgeColor }]} />
                  <Text style={[styles.activityBadgeText, { color: activity.badgeColor }]}>
                    {activity.badge}
                  </Text>
                </View>
              </Pressable>
            ))
          )}
        </View>

        <View style={styles.bottomActions}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/report")}
            style={({ pressed }) => [styles.primaryAction, pressed && styles.pressed]}
          >
            <Ionicons name="warning-outline" size={18} color={COLORS.white} />
            <Text style={styles.primaryActionText}>Report hazard</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/help")}
            style={({ pressed }) => [styles.secondaryAction, pressed && styles.pressed]}
          >
            <Ionicons name="hand-left-outline" size={18} color={COLORS.cyan} />
            <Text style={styles.secondaryActionText}>Get help</Text>
          </Pressable>
        </View>
        <Text style={styles.footerNote}>
          RoadNexus Dashboard · Local prototype analytics · Not a live safety monitoring service
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 34 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 20 },
  headerTextWrap: { flex: 1, paddingRight: 12 },
  eyebrow: { color: COLORS.cyan, fontSize: 10, fontWeight: "800", letterSpacing: 1.8 },
  pageTitle: { color: COLORS.white, fontSize: 27, fontWeight: "800", marginTop: 8 },
  pageSubtitle: { color: COLORS.textSecondary, fontSize: 12, lineHeight: 19, marginTop: 5 },
  refreshButton: { width: 44, height: 44, borderRadius: 14, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.78, transform: [{ scale: 0.985 }] },
  demoBanner: { backgroundColor: "#102B42", borderWidth: 1, borderColor: "#1C5267", borderRadius: 18, padding: 15, marginBottom: 25 },
  demoBannerHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  demoBadge: { flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: "#173D52", borderRadius: 20, paddingHorizontal: 10, paddingVertical: 6 },
  demoDot: { width: 7, height: 7, borderRadius: 5, backgroundColor: COLORS.orange },
  demoBadgeText: { color: COLORS.orange, fontSize: 9, fontWeight: "800", letterSpacing: 0.7 },
  updatedText: { color: COLORS.textSecondary, fontSize: 10 },
  demoDescription: { color: "#B7C9D8", fontSize: 11, lineHeight: 17, marginTop: 10 },
  sectionTitleWrap: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 8, marginBottom: 13 },
  sectionAccent: { width: 3, height: 22, borderRadius: 3, backgroundColor: COLORS.cyan },
  sectionTitleText: { flex: 1 },
  sectionTitle: { color: COLORS.white, fontSize: 13, fontWeight: "800", letterSpacing: 1 },
  sectionSubtitle: { color: COLORS.textSecondary, fontSize: 10, marginTop: 3 },
  filterRow: { flexDirection: "row", gap: 8, marginBottom: 13 },
  filterChip: { borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface, borderRadius: 20, paddingHorizontal: 13, paddingVertical: 8 },
  filterChipActive: { borderColor: COLORS.cyan, backgroundColor: "#103247" },
  filterText: { color: COLORS.textSecondary, fontSize: 10, fontWeight: "700" },
  filterTextActive: { color: COLORS.cyan },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 17 },
  statCard: { width: "47.5%", flexGrow: 1, minHeight: 130, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 17, padding: 13 },
  statIcon: { width: 35, height: 35, borderRadius: 11, alignItems: "center", justifyContent: "center", marginBottom: 10 },
  statValue: { color: COLORS.white, fontSize: 24, fontWeight: "800" },
  statLabel: { color: COLORS.white, fontSize: 11, fontWeight: "700", marginTop: 2 },
  statDetail: { color: COLORS.textSecondary, fontSize: 9, marginTop: 4 },
  panel: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 18, padding: 15, marginBottom: 18 },
  panelTitle: { color: COLORS.white, fontSize: 12, fontWeight: "800" },
  distributionRow: { marginVertical: 7 },
  distributionTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 7 },
  distributionLabel: { color: COLORS.textSecondary, fontSize: 11, flex: 1, paddingRight: 10 },
  distributionCount: { color: COLORS.white, fontSize: 11, fontWeight: "800" },
  track: { height: 7, borderRadius: 6, backgroundColor: "#071126", overflow: "hidden" },
  trackFill: { height: 7, borderRadius: 6, minWidth: 0 },
  emptyState: { alignItems: "center", paddingVertical: 19, paddingHorizontal: 10 },
  emptyStateCompact: { alignItems: "center", paddingVertical: 13, paddingHorizontal: 8 },
  emptyTitle: { color: COLORS.white, fontSize: 12, fontWeight: "800", marginTop: 9, textAlign: "center" },
  emptyDescription: { color: COLORS.textSecondary, fontSize: 10, lineHeight: 16, textAlign: "center", marginTop: 5, maxWidth: 260 },
  emptyInlineText: { color: COLORS.textSecondary, fontSize: 10, lineHeight: 16, paddingVertical: 8 },
  inlineAction: { flexDirection: "row", alignItems: "center", gap: 7, marginTop: 11 },
  inlineActionText: { color: COLORS.cyan, fontSize: 11, fontWeight: "800" },
  connectivityHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 11 },
  offlineBadge: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#392D1B", borderRadius: 20, paddingHorizontal: 9, paddingVertical: 6 },
  offlineDot: { width: 6, height: 6, borderRadius: 4, backgroundColor: COLORS.orange },
  offlineBadgeText: { color: COLORS.orange, fontSize: 9, fontWeight: "800" },
  statusItem: { flexDirection: "row", alignItems: "center", paddingVertical: 11, borderTopWidth: 1, borderTopColor: "#1D2D47", gap: 10 },
  statusIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: "#103247", alignItems: "center", justifyContent: "center" },
  statusLabel: { color: COLORS.textSecondary, fontSize: 11, flex: 1 },
  statusValueWrap: { flexDirection: "row", alignItems: "center", gap: 6 },
  statusValue: { color: COLORS.orange, fontSize: 10, fontWeight: "800" },
  connectivityNote: { color: COLORS.textSecondary, fontSize: 10, lineHeight: 16, marginTop: 8 },
  activityRow: { flexDirection: "row", alignItems: "flex-start", gap: 10, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: "#1D2D47" },
  activityIcon: { width: 36, height: 36, borderRadius: 11, backgroundColor: "#103247", alignItems: "center", justifyContent: "center" },
  activityDetails: { flex: 1, minWidth: 0 },
  activityTitle: { color: COLORS.white, fontSize: 11, fontWeight: "800" },
  activitySubtitle: { color: COLORS.cyan, fontSize: 9, fontWeight: "700", marginTop: 3 },
  activityMeta: { color: COLORS.textSecondary, fontSize: 9, marginTop: 4 },
  activityBadge: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 8, paddingVertical: 5, flexDirection: "row", alignItems: "center", gap: 5, maxWidth: 105 },
  badgeDot: { width: 6, height: 6, borderRadius: 4 },
  activityBadgeText: { fontSize: 8, fontWeight: "800" },
  errorCard: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "#351D29", borderWidth: 1, borderColor: "#713342", borderRadius: 14, padding: 13, marginBottom: 15 },
  errorTextWrap: { flex: 1 },
  errorTitle: { color: COLORS.white, fontSize: 11, fontWeight: "800" },
  errorDescription: { color: COLORS.textSecondary, fontSize: 9, lineHeight: 14, marginTop: 3 },
  retryText: { color: COLORS.cyan, fontSize: 10, fontWeight: "800" },
  loadingCard: { minHeight: 110, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 17, alignItems: "center", justifyContent: "center", gap: 9, marginBottom: 17 },
  loadingText: { color: COLORS.textSecondary, fontSize: 10 },
  bottomActions: { flexDirection: "row", gap: 10, marginTop: 2 },
  primaryAction: { flex: 1, minHeight: 48, borderRadius: 13, backgroundColor: COLORS.primary, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  primaryActionText: { color: COLORS.white, fontSize: 10, fontWeight: "800" },
  secondaryAction: { flex: 1, minHeight: 48, borderRadius: 13, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  secondaryActionText: { color: COLORS.cyan, fontSize: 10, fontWeight: "800" },
  footerNote: { color: "#64748B", fontSize: 9, lineHeight: 14, textAlign: "center", marginTop: 16, paddingHorizontal: 8 },
});

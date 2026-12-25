import { useColors } from "./appTheme";
import { useRecord } from "./api";

export function useRatings() {
  const COLORS = useColors();
  return {
    Low: COLORS.green,
    Moderate: COLORS.orange,
    High: COLORS.light ? "#A4440B" : "#F97316",
    Critical: COLORS.red,
  };
}
export type Severity = keyof ReturnType<typeof useRatings>;

type Group = {
  kind: "Report" | "Help";
  title: string;
  severity: Severity | null;
  total: number;
};
type Entry = Omit<Group, "total"> & {
  id: number;
  description: string;
  created: string;
  latitude: number | null;
  longitude: number | null;
  files: number;
};
type Summary = { counts: Group[]; recent: Entry[] };

export function useActivity(days = "all") {
  const COLORS = useColors();
  const ratings = useRatings();
  const {data, error, retry} = useRecord<Summary>("/dashboard?days=" + days, 10000);
  const counts = data?.counts ?? [];
  const total = (kind: Group["kind"]) => counts.reduce((sum, g) =>
    sum + (g.kind === kind ? g.total : 0), 0);
  const activities = (data?.recent ?? []).map(row => {
    const report = row.kind === "Report";
    return {
      id: String(row.id), kind: report ? "report" : "help", title: row.title,
      hasLocation: row.latitude != null && row.longitude != null,
      location: row.latitude == null || row.longitude == null ? "Location unavailable" :
        row.latitude.toFixed(5) + ", " + row.longitude.toFixed(5),
      occurredAt: row.created, subtitle: row.description || (report ? "Hazard report" : "Assistance request"),
      files: row.files, badge: report ? row.severity ?? "Unrated" : "Saved",
      badgeColor: row.severity ? ratings[row.severity] : COLORS.textSecondary,
      icon: report ? "warning-outline" as const : "hand-left-outline" as const,
      route: report ? "/report" as const : "/help" as const,
    };
  });
  return { activities, counts, reportCount:total("Report"), helpCount:total("Help"),
    isLoading:!data && !error, loadError:error, retry };
}

import AsyncStorage from "@react-native-async-storage/async-storage";
import type { DemoReport } from "../types/demoReport";

const STORAGE_KEY = "@roadnexus/demo-reports/v1";
const MAX_SAVED_REPORTS = 50;

function isDemoReport(value: unknown): value is DemoReport {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const report = value as Record<string, unknown>;
  return (
    typeof report.id === "string" &&
    typeof report.hazard === "string" &&
    typeof report.severity === "string" &&
    ["Low", "Moderate", "High", "Critical"].includes(report.severity) &&
    typeof report.description === "string" &&
    typeof report.location === "string" &&
    typeof report.reportedAt === "string" &&
    !Number.isNaN(Date.parse(report.reportedAt))
  );
}

/** Read the latest locally saved demo reports, newest first. */
export async function getDemoReports(): Promise<DemoReport[]> {
  const storedValue = await AsyncStorage.getItem(STORAGE_KEY);
  if (!storedValue) {
    return [];
  }

  const parsed: unknown = JSON.parse(storedValue);
  if (!Array.isArray(parsed)) {
    return [];
  }

  return parsed
    .filter(isDemoReport)
    .sort(
      (first, second) =>
        Date.parse(second.reportedAt) - Date.parse(first.reportedAt),
    );
}

/** Save a demo report locally and retain at most the 50 most recent records. */
export async function saveDemoReport(report: DemoReport): Promise<DemoReport[]> {
  const existingReports = await getDemoReports();
  const updatedReports = [
    report,
    ...existingReports.filter((item) => item.id !== report.id),
  ]
    .sort(
      (first, second) =>
        Date.parse(second.reportedAt) - Date.parse(first.reportedAt),
    )
    .slice(0, MAX_SAVED_REPORTS);

  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updatedReports));
  return updatedReports;
}

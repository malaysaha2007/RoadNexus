export type DemoReportSeverity = "Low" | "Moderate" | "High" | "Critical";

/** A report preview stored on this device; it is not a server-side incident. */
export interface DemoReport {
  id: string;
  hazard: string;
  severity: DemoReportSeverity;
  description: string;
  location: string;
  /** ISO-8601 timestamp generated when the user submits the local preview. */
  reportedAt: string;
}

export type IncidentType =
  | "Debris"
  | "Fire / Smoke"
  | "Pothole"
  | "Accident"
  | "Roadblock"
  | "Traffic Jam"
  | "Vehicle Breakdown"
  | "Other Hazard";

export interface IncidentOption {
  title: IncidentType;
  icon: string;
  description: string;
}

export interface ReportLocation {
  latitude: number;
  longitude: number;
}

export interface ReportFormData {
  incidentType: IncidentType | null;
  description: string;
  location: ReportLocation | null;
  mediaUris: string[];
}

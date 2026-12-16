import { ReportFormData } from "../types/report";

export function validateReport(data: ReportFormData): string | null {
  if (!data.incidentType) {
    return "Please select an incident type.";
  }

  if (!data.description.trim()) {
    return "Please provide an incident description.";
  }

  if (!data.location) {
    return "Please detect your current location.";
  }

  return null;
}

export function prepareReportPayload(data: ReportFormData) {
  return {
    incident_type: data.incidentType,
    description: data.description.trim(),
    location: {
      latitude: data.location!.latitude,
      longitude: data.location!.longitude,
    },

  };
}

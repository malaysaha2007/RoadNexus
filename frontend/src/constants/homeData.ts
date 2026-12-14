import type { VehicleMetric, QuickAction } from "../types/home";

// Static sample profile only. Replace with backend/device data when integration is ready.
export const VEHICLE_DATA = {
  name: "My Vehicle",
  registrationNumber: "MP 20 XX 1234",
  status: "DEMO MODE",
};

export const VEHICLE_METRICS: VehicleMetric[] = [
  {
    icon: "speedometer-outline",
    label: "Speed",
    value: "--",
    unit: "km/h",
  },
  {
    icon: "water-outline",
    label: "Fuel",
    value: "--",
    unit: "%",
  },
  {
    icon: "navigate-outline",
    label: "GPS",
    value: "--",
    unit: "status",
  },
];

export const QUICK_ACTIONS: QuickAction[] = [
  {
    title: "Report Hazard",
    description: "Report a road problem",
    icon: "alert-circle-outline",
    route: "/report",
    color: "#1554A5",
  },
  {
    title: "Get Help",
    description: "Request emergency support",
    icon: "hand-left-outline",
    route: "/help",
    color: "#0E647A",
  },
];

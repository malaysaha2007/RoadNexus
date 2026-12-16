import { COLORS } from "./colors";

import type {
  OverviewItem,
  RoadEvent,
  HelpRequest,
} from "../types/dashboard";

export const OVERVIEW_ITEMS: OverviewItem[] = [
  {
    title: "Nearby Reports",
    value: "08",
    subtitle: "Reported road hazards",
    icon: "alert-circle-outline",
    color: COLORS.orange,
  },
  {
    title: "Active Alerts",
    value: "03",
    subtitle: "Requiring attention",
    icon: "notifications-outline",
    color: COLORS.red,
  },
  {
    title: "Connected Vehicles",
    value: "24",
    subtitle: "Nearby V2V network",
    icon: "car-sport-outline",
    color: COLORS.cyan,
  },
  {
    title: "Help Requests",
    value: "02",
    subtitle: "Assistance activity",
    icon: "help-buoy-outline",
    color: COLORS.primary,
  },
];

export const ROAD_EVENTS: RoadEvent[] = [
  {
    id: "1",
    title: "Pothole Detected",
    description: "Road surface damage reported",
    distance: "1.2 km away",
    time: "5 min ago",
    severity: "Warning",
    icon: "alert-circle-outline",
  },
  {
    id: "2",
    title: "Accident Reported",
    description: "Vehicle accident reported nearby",
    distance: "2.4 km away",
    time: "12 min ago",
    severity: "Critical",
    icon: "car-outline",
  },
  {
    id: "3",
    title: "Traffic Congestion",
    description: "Slow-moving traffic detected",
    distance: "3.1 km away",
    time: "18 min ago",
    severity: "Info",
    icon: "car-sport-outline",
  },
];

export const HELP_REQUESTS: HelpRequest[] = [
  {
    id: "1",
    title: "Roadside Assistance",
    description: "Vehicle breakdown assistance",
    status: "Pending",
    time: "10 min ago",
  },
  {
    id: "2",
    title: "Emergency Support",
    description: "Nearby driver assistance",
    status: "Accepted",
    time: "25 min ago",
  },
];

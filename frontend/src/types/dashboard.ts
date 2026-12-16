import type { ComponentProps } from "react";
import { Ionicons } from "@expo/vector-icons";

export type DashboardIcon = ComponentProps<
  typeof Ionicons
>["name"];

export type EventSeverity = "Critical" | "Warning" | "Info";

export interface OverviewItem {
  title: string;
  value: string;
  subtitle: string;
  icon: DashboardIcon;
  color: string;
}

export interface RoadEvent {
  id: string;
  title: string;
  description: string;
  distance: string;
  time: string;
  severity: EventSeverity;
  icon: DashboardIcon;
}

export interface HelpRequest {
  id: string;
  title: string;
  description: string;
  status: "Pending" | "Accepted" | "Completed";
  time: string;
}
